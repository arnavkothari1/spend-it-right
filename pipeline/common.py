"""Paths and names shared by every step."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
RESULTS = ROOT / "results"
INDIAN = ["hindi", "indian-latin", "bengali", "telugu", "tamil", "malayalam", "punjabi", "gujarati", "kannada"]
