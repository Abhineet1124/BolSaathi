from pathlib import Path
from datetime import datetime
import json
import math
import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

app = FastAPI(title="BolSaathi API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Set BOLSAATHI_DATA_FILE to override this path.
# Local default: a data folder beside this Python file.
DATA_FILE = Path(
    os.getenv(
        "BOLSAATHI_DATA_FILE",
        str(Path(__file__).resolve().parent / "data" / "transactions.json"),
    )
)


def load_transactions():
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)

    if not DATA_FILE.exists():
        return []

    try:
        with DATA_FILE.open("r", encoding="utf-8") as file:
            data = json.load(file)
    except json.JSONDecodeError as error:
        raise HTTPException(
            status_code=500,
            detail="The transaction data file contains invalid JSON.",
        ) from error
    except OSError as error:
        raise HTTPException(
            status_code=500,
            detail="Could not read the transaction data file.",
        ) from error

    if not isinstance(data, list):
        raise HTTPException(
            status_code=500,
            detail="The transaction data file must contain a JSON list.",
        )

    return data


def save_transactions(transactions):
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)

    try:
        with DATA_FILE.open("w", encoding="utf-8") as file:
            json.dump(
                transactions,
                file,
                ensure_ascii=False,
                indent=2,
            )
    except OSError as error:
        raise HTTPException(
            status_code=500,
            detail="Could not save transaction data.",
        ) from error


class TransactionInput(BaseModel):
    customer_name: str = Field(min_length=1, max_length=120)
    amount: float = Field(gt=0)

    @field_validator("customer_name")
    @classmethod
    def validate_customer_name(cls, value):
        value = value.strip()

        if not value:
            raise ValueError("Customer name is required.")

        return value

    @field_validator("amount")
    @classmethod
    def validate_amount(cls, value):
        if not math.isfinite(value):
            raise ValueError("Amount must be a valid number.")

        return round(value, 2)


def transaction_name(transaction):
    return str(transaction.get("name", "")).strip()


def transaction_amount(transaction):
    try:
        amount = float(transaction.get("amount", 0))
        return amount if math.isfinite(amount) else 0.0
    except (TypeError, ValueError):
        return 0.0


def transaction_type(transaction):
    return transaction.get("type", "udhaar")


def get_customer_balance(transactions, customer_name: str) -> float:
    customer_key = customer_name.strip().casefold()
    balance = 0.0

    for transaction in transactions:
        if transaction_name(transaction).casefold() != customer_key:
            continue

        amount = transaction_amount(transaction)

        if transaction_type(transaction) == "payment":
            balance -= amount
        else:
            balance += amount

    return round(max(0.0, balance), 2)


def next_transaction_id(transactions) -> int:
    ids = []

    for transaction in transactions:
        try:
            ids.append(int(transaction.get("id", 0)))
        except (TypeError, ValueError):
            continue

    return max(ids, default=0) + 1


def create_transaction(
    customer_name: str,
    amount: float,
    transaction_type_value: str,
):
    name = customer_name.strip()

    if not name:
        raise HTTPException(
            status_code=400,
            detail="Customer name is required.",
        )

    if not math.isfinite(amount) or amount <= 0:
        raise HTTPException(
            status_code=400,
            detail="Amount must be a positive valid number.",
        )

    amount = round(amount, 2)
    transactions = load_transactions()

    if transaction_type_value == "payment":
        outstanding_balance = get_customer_balance(transactions, name)

        if amount > outstanding_balance:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Payment cannot exceed the outstanding balance of "
                    f"₹{outstanding_balance:g} for {name}."
                ),
            )

    transaction = {
        "id": next_transaction_id(transactions),
        "name": name,
        "amount": amount,
        "type": transaction_type_value,
        "date": datetime.now().astimezone().isoformat(),
    }

    transactions.insert(0, transaction)
    save_transactions(transactions)

    if transaction_type_value == "payment":
        message = f"₹{amount:g} payment recorded for {name}"
    else:
        message = f"₹{amount:g} udhaar saved for {name}"

    return {
        "message": message,
        "transaction": transaction,
    }


@app.get("/")
def home():
    return {"message": "BolSaathi API is running"}


@app.get("/transactions")
def get_transactions():
    return load_transactions()


@app.post("/transactions")
def add_transaction(data: TransactionInput):
    return create_transaction(
        customer_name=data.customer_name,
        amount=data.amount,
        transaction_type_value="udhaar",
    )


@app.post("/payments")
def add_payment(data: TransactionInput):
    return create_transaction(
        customer_name=data.customer_name,
        amount=data.amount,
        transaction_type_value="payment",
    )


@app.delete("/transactions/{transaction_id}")
def delete_transaction(transaction_id: int):
    transactions = load_transactions()

    for index, transaction in enumerate(transactions):
        try:
            current_id = int(transaction.get("id", -1))
        except (TypeError, ValueError):
            continue

        if current_id == transaction_id:
            deleted_transaction = transactions.pop(index)
            save_transactions(transactions)

            return {
                "message": "Transaction deleted successfully",
                "transaction": deleted_transaction,
            }

    raise HTTPException(
        status_code=404,
        detail="Transaction not found.",
    )


@app.get("/customers")
def get_customers():
    transactions = load_transactions()
    customers = {}

    for transaction in transactions:
        name = transaction_name(transaction)

        if not name:
            continue

        key = name.casefold()
        amount = transaction_amount(transaction)
        current_type = transaction_type(transaction)

        if key not in customers:
            customers[key] = {
                "name": name,
                "total_udhaar": 0.0,
                "transaction_count": 0,
                "last_transaction_date": None,
            }

        if current_type == "payment":
            customers[key]["total_udhaar"] -= amount
        else:
            customers[key]["total_udhaar"] += amount

        customers[key]["transaction_count"] += 1

        transaction_date = transaction.get("date")

        if transaction_date and (
            customers[key]["last_transaction_date"] is None
            or transaction_date
            > customers[key]["last_transaction_date"]
        ):
            customers[key]["last_transaction_date"] = transaction_date

    for customer in customers.values():
        customer["total_udhaar"] = round(
            max(0.0, customer["total_udhaar"]),
            2,
        )

    return sorted(
        customers.values(),
        key=lambda customer: customer["name"].casefold(),
    )


@app.get("/customers/{customer_name}/transactions")
def get_customer_transactions(customer_name: str):
    customer_key = customer_name.strip().casefold()
    transactions = load_transactions()

    return [
        transaction
        for transaction in transactions
        if transaction_name(transaction).casefold() == customer_key
    ]