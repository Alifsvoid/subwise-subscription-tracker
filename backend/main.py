import hashlib
from datetime import datetime, timedelta, timezone
from typing import List, Optional
import jwt
from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr
from sqlalchemy import Boolean, Column, Float, ForeignKey, Integer, String, create_engine
from sqlalchemy.orm import Session, declarative_base, relationship, sessionmaker


# 1. Database Setup
DATABASE_URL = "sqlite:///./subwise.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

SECRET_KEY = "subwise_jwt_secret_key_change_in_production"
ALGORITHM = "HS256"


# 2. Database Models
class UserDB(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)

    subscriptions = relationship(
        "SubscriptionDB", back_populates="owner", cascade="all, delete-orphan"
    )


class SubscriptionDB(Base):
    __tablename__ = "subscriptions"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    category = Column(String, nullable=False)
    price = Column(Float, nullable=False)
    billing_cycle = Column(String, nullable=False, default="monthly")  # "monthly" or "yearly"
    next_billing_date = Column(String, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    # Feature columns
    currency = Column(String, nullable=False, default="USD")
    payment_method = Column(String, nullable=False, default="Credit Card")
    is_trial = Column(Boolean, nullable=False, default=False)
    reminder_enabled = Column(Boolean, nullable=False, default=True)
    is_active = Column(Boolean, nullable=False, default=True)

    owner = relationship("UserDB", back_populates="subscriptions")


Base.metadata.create_all(bind=engine)


# 3. Security Helpers
def hash_password(password: str) -> str:
    salt = "subwise_secure_salt_2026"
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 100000
    ).hex()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return hash_password(plain_password) == hashed_password


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    if "sub" in to_encode:
        to_encode["sub"] = str(to_encode["sub"])
    expire = datetime.now(timezone.utc) + timedelta(days=7)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def send_email_notification_task(email: str, sub_name: str, renewal_date: str):
    print("--- EMAIL NOTIFICATION SENT ---")
    print(f"To: {email}")
    print(f"Subject: Alert: Upcoming Subscription Renewal for {sub_name}")
    print(f"Body: Your subscription for '{sub_name}' renews on {renewal_date}.")
    print("-------------------------------")


# 4. Schemas
class UserAuth(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class SubscriptionCreate(BaseModel):
    name: str
    category: str
    price: float
    billing_cycle: str = "monthly"
    next_billing_date: str
    currency: str = "USD"
    payment_method: str = "Credit Card"
    is_trial: bool = False
    reminder_enabled: bool = True


class SubscriptionUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    price: Optional[float] = None
    billing_cycle: Optional[str] = None
    next_billing_date: Optional[str] = None
    currency: Optional[str] = None
    payment_method: Optional[str] = None
    is_trial: Optional[bool] = None
    reminder_enabled: Optional[bool] = None
    is_active: Optional[bool] = None


class SubscriptionResponse(SubscriptionCreate):
    id: int
    user_id: int
    is_active: bool

    class Config:
        from_attributes = True


# 5. App & Auth Middleware
app = FastAPI(title="SubWise API")

app = FastAPI(title="SubWise API")

# Updated CORS Setup: allow_credentials must be False when using wildcard origins with Bearer tokens
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> UserDB:
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        sub = payload.get("sub")
        if sub is None:
            raise HTTPException(status_code=401, detail="Invalid token payload")
        user_id = int(sub)
    except Exception as e:
        raise HTTPException(
            status_code=401, detail=f"Invalid or expired token: {str(e)}"
        )

    user = db.query(UserDB).filter(UserDB.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user


# 6. Auth Endpoints
@app.post("/register", response_model=TokenResponse)
def register(user_data: UserAuth, db: Session = Depends(get_db)):
    existing = db.query(UserDB).filter(UserDB.email == user_data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email is already registered")

    new_user = UserDB(
        email=user_data.email, hashed_password=hash_password(user_data.password)
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = create_access_token({"sub": new_user.id, "email": new_user.email})
    return {"access_token": token, "token_type": "bearer"}


@app.post("/login", response_model=TokenResponse)
def login(user_data: UserAuth, db: Session = Depends(get_db)):
    user = db.query(UserDB).filter(UserDB.email == user_data.email).first()
    if not user or not verify_password(user_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Invalid email or password")

    token = create_access_token({"sub": user.id, "email": user.email})
    return {"access_token": token, "token_type": "bearer"}


# 7. Subscription Endpoints
@app.get("/subscriptions", response_model=List[SubscriptionResponse])
def get_subscriptions(
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(SubscriptionDB)
        .filter(SubscriptionDB.user_id == current_user.id)
        .all()
    )


@app.post("/subscriptions", response_model=SubscriptionResponse)
def create_subscription(
    sub: SubscriptionCreate,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db_sub = SubscriptionDB(**sub.model_dump(), user_id=current_user.id, is_active=True)
    db.add(db_sub)
    db.commit()
    db.refresh(db_sub)
    return db_sub


@app.put("/subscriptions/{sub_id}", response_model=SubscriptionResponse)
def update_subscription(
    sub_id: int,
    sub: SubscriptionUpdate,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db_sub = (
        db.query(SubscriptionDB)
        .filter(
            SubscriptionDB.id == sub_id,
            SubscriptionDB.user_id == current_user.id,
        )
        .first()
    )
    if not db_sub:
        raise HTTPException(status_code=404, detail="Subscription not found")

    # Only update fields that were explicitly provided in the request
    update_data = sub.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_sub, key, value)

    db.commit()
    db.refresh(db_sub)
    return db_sub


@app.delete("/subscriptions/{sub_id}")
def delete_subscription(
    sub_id: int,
    hard_delete: bool = True,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db_sub = (
        db.query(SubscriptionDB)
        .filter(
            SubscriptionDB.id == sub_id,
            SubscriptionDB.user_id == current_user.id,
        )
        .first()
    )
    if not db_sub:
        raise HTTPException(status_code=404, detail="Subscription not found")

    if hard_delete:
        db.delete(db_sub)
    else:
        db_sub.is_active = False

    db.commit()
    return {"message": "Subscription deleted successfully"}


@app.post("/subscriptions/{sub_id}/notify")
def send_reminder(
    sub_id: int,
    background_tasks: BackgroundTasks,
    current_user: UserDB = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db_sub = (
        db.query(SubscriptionDB)
        .filter(
            SubscriptionDB.id == sub_id,
            SubscriptionDB.user_id == current_user.id,
        )
        .first()
    )
    if not db_sub:
        raise HTTPException(status_code=404, detail="Subscription not found")

    background_tasks.add_task(
        send_email_notification_task,
        current_user.email,
        db_sub.name,
        db_sub.next_billing_date,
    )
    return {"message": f"Email alert queued for {current_user.email}"}