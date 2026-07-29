from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import create_engine, Column, Integer, String, Float
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from typing import List

# ==========================================
# 1. DATABASE CONFIGURATION (SQLite)
# ==========================================
DATABASE_URL = "sqlite:///./subwise.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# ==========================================
# 2. SQLALCHEMY DATABASE MODEL
# ==========================================
class SubscriptionModel(Base):
    __tablename__ = "subscriptions"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    cost = Column(Float, nullable=False)
    billing_cycle = Column(String, nullable=False)

Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ==========================================
# 3. PYDANTIC SCHEMAS
# ==========================================
class SubscriptionCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    cost: float = Field(..., gt=0)
    billing_cycle: str = Field(...)

class SubscriptionResponse(BaseModel):
    id: int
    name: str
    cost: float
    billing_cycle: str

    class Config:
        from_attributes = True

# ==========================================
# 4. FASTAPI APP & CORS CONFIGURATION
# ==========================================
app = FastAPI(title="SubWise Subscription Tracker API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==========================================
# 5. API ENDPOINTS (NO TRAILING SLASHES)
# ==========================================

@app.get("/subscriptions", response_model=List[SubscriptionResponse])
def get_subscriptions(db: Session = Depends(get_db)):
    return db.query(SubscriptionModel).all()


@app.post("/subscriptions", response_model=SubscriptionResponse, status_code=status.HTTP_201_CREATED)
def create_subscription(subscription: SubscriptionCreate, db: Session = Depends(get_db)):
    new_sub = SubscriptionModel(
        name=subscription.name,
        cost=subscription.cost,
        billing_cycle=subscription.billing_cycle
    )
    db.add(new_sub)
    db.commit()
    db.refresh(new_sub)
    return new_sub


@app.put("/subscriptions/{sub_id}", response_model=SubscriptionResponse)
def update_subscription(sub_id: int, subscription: SubscriptionCreate, db: Session = Depends(get_db)):
    db_sub = db.query(SubscriptionModel).filter(SubscriptionModel.id == sub_id).first()
    if not db_sub:
        raise HTTPException(status_code=404, detail="Subscription not found")
    
    db_sub.name = subscription.name
    db_sub.cost = subscription.cost
    db_sub.billing_cycle = subscription.billing_cycle

    db.commit()
    db.refresh(db_sub)
    return db_sub


@app.delete("/subscriptions/{sub_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subscription(sub_id: int, db: Session = Depends(get_db)):
    db_sub = db.query(SubscriptionModel).filter(SubscriptionModel.id == sub_id).first()
    if not db_sub:
        raise HTTPException(status_code=404, detail="Subscription not found")

    db.delete(db_sub)
    db.commit()
    return None