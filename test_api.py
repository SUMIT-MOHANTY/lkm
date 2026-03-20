"""
Simple API test script to verify Todo functionality
"""

import requests
import json

BASE_URL = "http://localhost:8000"

def test_create_todo():
    """Test creating a todo"""
    data = {"title": "Test Todo", "completed": False}
    response = requests.post(f"{BASE_URL}/todos", json=data)
    print("Create todo response:", response.json())
    return response.json()['todo']['id']

def test_get_todos():
    """Test getting all todos"""
    response = requests.get(f"{BASE_URL}/todos")
    print("Get todos response:", response.json())

def test_get_todo(todo_id):
    """Test getting a specific todo"""
    response = requests.get(f"{BASE_URL}/todos/{todo_id}")
    print(f"Get todo {todo_id} response:", response.json())

def test_update_todo(todo_id):
    """Test updating a todo"""
    data = {"title": "Updated Todo", "completed": True}
    response = requests.put(f"{BASE_URL}/todos/{todo_id}", json=data)
    print("Update todo response:", response.json())

def test_delete_todo(todo_id):
    """Test deleting a todo"""
    response = requests.delete(f"{BASE_URL}/todos/{todo_id}")
    print("Delete todo response:", response.json())

if __name__ == "__main__":
    test_get_todos()
    todo_id = test_create_todo()
    test_get_todo(todo_id)
    test_update_todo(todo_id)
    test_get_todo(todo_id)
    test_delete_todo(todo_id)
