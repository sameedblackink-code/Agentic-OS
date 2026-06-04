from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import create_tables
from routes import leads, creatives, campaigns, audit, analytics

# Create database tables
create_tables()

app = FastAPI(title="Agentic OS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For test purposes
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(leads.router)
app.include_router(creatives.router)
app.include_router(campaigns.router)
app.include_router(audit.router)
app.include_router(analytics.router)

@app.get("/health")
def health_check():
    return {"status": "ok"}

