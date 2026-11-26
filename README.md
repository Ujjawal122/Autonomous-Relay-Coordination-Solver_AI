# GridGuard AI - Autonomous Power System Protection Engine

GridGuard AI is an autonomous protection engineering system that models radial distribution feeders, solves 3-phase symmetrical fault currents using the Per-Unit system, evaluates IEC 60255 inverse-time overcurrent relay coordination (CTI), and leverages an autonomous AI agent to iteratively optimize relay settings to eliminate miscoordinations and Arc-Flash hazards.

## System Architecture

- **Backend**: FastAPI with Python 3.13
- **Physics Core**: Per-Unit short-circuit solver & IEC 60255 IDMT curves (Standard Inverse, Very Inverse, Extremely Inverse)
- **Autonomous Agent**: Protection Engineer agent using Groq API tool-calling for deterministic relay tuning
- **Standards**: IEC 60255-151, IEEE 1584 Arc-Flash calculations

## Getting Started

### 1. Backend Setup
```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Run Backend Server
```powershell
uvicorn app.main:app --reload --port 8000
```

### 3. Run Tests
```powershell
pytest
```
