from fastapi import FastAPI, HTTPException, Depends, status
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
    billing_cycle = Column(String, nullable=False)  # e.g., "Monthly", "Yearly"

# Create the database tables automatically
Base.metadata.create_all(bind=engine)

# Dependency to get the database session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ==========================================
# 3. PYDANTIC SCHEMAS (Data Validation)
# ==========================================
class SubscriptionCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, example="Netflix")
    cost: float = Field(..., gt=0, example=15.99)
    billing_cycle: str = Field(..., example="Monthly")

class SubscriptionResponse(BaseModel):
    id: int
    name: str
    cost: float
    billing_cycle: str

    class Config:
        from_attributes = True

# ==========================================
# 4. FASTAPI APPLICATION & ENDPOINTS
# ==========================================
app = FastAPI(title="SubWise Subscription Tracker API")

@app.post("/subscriptions/", response_model=SubscriptionResponse, status_code=status.HTTP_201_CREATED)
def create_subscription(subscription: SubscriptionCreate, db: Session = Depends(get_db)):
    """
    Endpoint to add a new subscription. 
    Validates data via Pydantic and persists it via SQLAlchemy.
    """
    new_sub = SubscriptionModel(
        name=subscription.name,
        cost=subscription.cost,
        billing_cycle=subscription.billing_cycle
    )
    db.add(new_sub)
    db.commit()
    db.refresh(new_sub)
    return new_sub