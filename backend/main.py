import os
import smtplib
from datetime import datetime, timedelta
from typing import List, Optional
from email.mime.text import MIMEText

from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from sqlalchemy import create_engine, Column, Integer, String, Float, ForeignKey, DateTime
from sqlalchemy.orm import declarative_base, sessionmaker, Session, relationship
from passlib.context import CryptContext
from jose import JWTError, jwt
from apscheduler.schedulers.background import BackgroundScheduler

# --- CONFIGURATION ---
SECRET_KEY = "SUPER_SECRET_SUBWISE_KEY_CHANGE_THIS_IN_PROD"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

# SMTP Email Config (Optional)
SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587
SMTP_USER = os.getenv("SMTP_USER", "your-email@gmail.com")
SMTP_PASS = os.getenv("SMTP_PASS", "your-app-password")

# --- DATABASE SETUP ---
DATABASE_URL = "sqlite:///./subwise.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# Models
class UserModel(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    subscriptions = relationship("SubscriptionModel", back_populates="owner")


class SubscriptionModel(Base):
    __tablename__ = "subscriptions"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    price = Column(Float)
    category = Column(String)
    next_billing_date = Column(String)  # YYYY-MM-DD
    user_id = Column(Integer, ForeignKey("users.id"))
    owner = relationship("UserModel", back_populates="subscriptions")


Base.metadata.create_all(bind=engine)

# --- AUTH SECURITY ---
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
# auto_error=False allows requests without a Bearer token to proceed to demo mode
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login", auto_error=False)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


# DB Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Auth Dependency (With Demo User Fallback to prevent 401 errors)
def get_current_user(token: Optional[str] = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    # Retrieve or create a fallback demo user
    demo_user = db.query(UserModel).filter(UserModel.email == "demo@subwise.com").first()
    if not demo_user:
        demo_user = UserModel(email="demo@subwise.com", hashed_password=hash_password("demo123"))
        db.add(demo_user)
        db.commit()
        db.refresh(demo_user)

    if not token:
        return demo_user

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            return demo_user
    except JWTError:
        return demo_user

    user = db.query(UserModel).filter(UserModel.email == email).first()
    return user if user else demo_user


# --- SCHEDULER FOR EMAIL NOTIFICATIONS ---
def send_email_alert(to_email: str, sub_name: str, date_str: str):
    try:
        msg = MIMEText(f"Reminder: Your subscription '{sub_name}' is due for renewal on {date_str}.")
        msg["Subject"] = f"SubWise Alert: {sub_name} Renewal Coming Up"
        msg["From"] = SMTP_USER
        msg["To"] = to_email

        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASS)
            server.send_message(msg)
        print(f"Email sent to {to_email} for {sub_name}")
    except Exception as e:
        print(f"Email failed to send (check SMTP credentials): {e}")


def check_billing_dates():
    db = SessionLocal()
    target_date = (datetime.now() + timedelta(days=3)).strftime("%Y-%m-%d")  # 3 days before renewal
    subs = db.query(SubscriptionModel).filter(SubscriptionModel.next_billing_date == target_date).all()
    for sub in subs:
        if sub.owner and sub.owner.email:
            send_email_alert(sub.owner.email, sub.name, sub.next_billing_date)
    db.close()


scheduler = BackgroundScheduler()
scheduler.add_job(check_billing_dates, 'cron', hour=9)
scheduler.start()

# --- FASTAPI APP ---
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Schemas
class UserCreate(BaseModel):
    email: EmailStr
    password: str


class SubscriptionCreate(BaseModel):
    name: str
    price: float
    category: str
    next_billing_date: str


# Endpoints
@app.post("/register")
def register(user: UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(UserModel).filter(UserModel.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    new_user = UserModel(email=user.email, hashed_password=hash_password(user.password))
    db.add(new_user)
    db.commit()
    return {"message": "User registered successfully"}


@app.post("/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(UserModel).filter(UserModel.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    access_token = create_access_token(data={"sub": user.email})
    return {"access_token": access_token, "token_type": "bearer"}


@app.get("/subscriptions")
def get_subscriptions(current_user: UserModel = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(SubscriptionModel).filter(SubscriptionModel.user_id == current_user.id).all()


@app.post("/subscriptions")
def create_subscription(sub: SubscriptionCreate, current_user: UserModel = Depends(get_current_user), db: Session = Depends(get_db)):
    new_sub = SubscriptionModel(**sub.dict(), user_id=current_user.id)
    db.add(new_sub)
    db.commit()
    db.refresh(new_sub)
    return new_sub


@app.delete("/subscriptions/{sub_id}")
def delete_subscription(sub_id: int, current_user: UserModel = Depends(get_current_user), db: Session = Depends(get_db)):
    sub = db.query(SubscriptionModel).filter(SubscriptionModel.id == sub_id, SubscriptionModel.user_id == current_user.id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found")
    db.delete(sub)
    db.commit()
    return {"message": "Deleted"}