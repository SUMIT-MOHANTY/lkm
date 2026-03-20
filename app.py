from fastapi import FastAPI, HTTPException, Depends
from sqlalchemy import create_engine, Column, Integer, String, Boolean
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from pydantic import BaseModel
import os
import logging

# Setup logging for security monitoring
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Database configuration with fallback
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./todos.db")
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {})

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# Todo model with security considerations
class Todo(Base):
    __tablename__ = "todos"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False, index=True)  # Enforce non-null
    completed = Column(Boolean, default=False, nullable=False)  # Default to False

    def to_dict(self):
        return {"id": self.id, "title": self.title, "completed": self.completed}

# Pydantic models for input validation
class TodoCreate(BaseModel):
    title: str
    completed: bool = False

    class Config:
        min_anystr_length = 1
        max_anystr_length = 200

class TodoUpdate(BaseModel):
    title: str | None = None
    completed: bool | None = None

    class Config:
        min_anystr_length = 1
        max_anystr_length = 200

# FastAPI app initialization
app = FastAPI(title="Todo API", version="1.0.0")

# Dependency for database session management
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Create tables on startup
@app.on_event("startup")
def create_db_tables():
    try:
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables created successfully")
    except Exception as e:
        logger.error(f"Database initialization failed: {e}")
        raise

# API Endpoints with security and validation
@app.post("/todos", response_model=dict)
def create_todo(todo: TodoCreate, db: Session = Depends(get_db)):
    """Create a new todo item with validation"""
    try:
        db_todo = Todo(title=todo.title.strip(), completed=todo.completed)
        db.add(db_todo)
        db.commit()
        db.refresh(db_todo)
        logger.info(f"Todo created: {db_todo.id}")
        return {"success": True, "todo": db_todo.to_dict()}
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to create todo: {e}")
        raise HTTPException(status_code=500, detail="Failed to create todo")

@app.get("/todos", response_model=dict)
def get_todos(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """Get all todos with pagination for performance"""
    try:
        todos = db.query(Todo).offset(skip).limit(limit).all()
        return {"todos": [todo.to_dict() for todo in todos]}
    except Exception as e:
        logger.error(f"Failed to fetch todos: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch todos")

@app.get("/todos/{todo_id}", response_model=dict)
def get_todo(todo_id: int, db: Session = Depends(get_db)):
    """Get a specific todo item"""
    try:
        todo = db.query(Todo).filter(Todo.id == todo_id).first()
        if not todo:
            raise HTTPException(status_code=404, detail="Todo not found")
        return {"todo": todo.to_dict()}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch todo {todo_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch todo")

@app.put("/todos/{todo_id}", response_model=dict)
def update_todo(todo_id: int, todo: TodoUpdate, db: Session = Depends(get_db)):
    """Update a todo item with validation"""
    try:
        db_todo = db.query(Todo).filter(Todo.id == todo_id).first()
        if not db_todo:
            raise HTTPException(status_code=404, detail="Todo not found")

        if todo.title is not None:
            db_todo.title = todo.title.strip()
        if todo.completed is not None:
            db_todo.completed = todo.completed

        db.commit()
        db.refresh(db_todo)
        logger.info(f"Todo updated: {db_todo.id}")
        return {"success": True, "todo": db_todo.to_dict()}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to update todo {todo_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to update todo")

@app.delete("/todos/{todo_id}", response_model=dict)
def delete_todo(todo_id: int, db: Session = Depends(get_db)):
    """Delete a todo item"""
    try:
        db_todo = db.query(Todo).filter(Todo.id == todo_id).first()
        if not db_todo:
            raise HTTPException(status_code=404, detail="Todo not found")

        db.delete(db_todo)
        db.commit()
        logger.info(f"Todo deleted: {todo_id}")
        return {"success": True, "message": "Todo deleted"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to delete todo {todo_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to delete todo")

# Health check endpoint
@app.get("/health")
def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "database": DATABASE_URL}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
