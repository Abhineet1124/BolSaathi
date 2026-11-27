import { useEffect, useRef, useState } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

function formatAmount(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function customerName(transaction) {
  return (
    transaction.customer_name ||
    transaction.customer ||
    transaction.name ||
    "Unknown customer"
  );
}

function amountOf(transaction) {
  return Number(transaction.amount) || 0;
}

function isPayment(transaction) {
  return transaction.type === "payment";
}

export default function App() {
  const [transactions, setTransactions] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [command, setCommand] = useState("");
  const [message, setMessage] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [customerHistory, setCustomerHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const recognitionRef = useRef(null);

  const totalCredit = transactions.reduce(
    (sum, transaction) =>
      sum +
      (isPayment(transaction)
        ? -amountOf(transaction)
        : amountOf(transaction)),
    0
  );

  useEffect(() => {
    loadTransactions();
    loadCustomers();

    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  async function loadTransactions() {
    try {
      setIsLoading(true);

      const response = await fetch(`${API_URL}/transactions`);
      if (!response.ok) throw new Error("Could not load transactions");

      const data = await response.json();
      setTransactions(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
      setMessage("Could not connect to the server. Is the backend running?");
    } finally {
      setIsLoading(false);
    }
  }

  async function loadCustomers() {
    try {
      const response = await fetch(`${API_URL}/customers`);
      if (!response.ok) throw new Error("Could not load customers");

      const data = await response.json();
      setCustomers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
      setMessage(
        "Could not load customer records. Check that the backend is updated."
      );
    }
  }

  async function loadCustomerHistory(name) {
    setSelectedCustomer(name);
    setCustomerHistory([]);
    setHistoryLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/customers/${encodeURIComponent(name)}/transactions`
      );

      if (!response.ok) throw new Error("Could not load customer history");

      const data = await response.json();
      setCustomerHistory(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
      setMessage("Could not load this customer's transaction history.");
    } finally {
      setHistoryLoading(false);
    }
  }

  function closeCustomerHistory() {
    setSelectedCustomer("");
    setCustomerHistory([]);
    setPaymentAmount("");
  }

  function parseCommand(text) {
    const normalized = text
      .trim()
      .replace(/[।,!?]/g, " ")
      .replace(/\s+/g, " ");

    const match = normalized.match(
      /^(.+?)\s+(?:ko\s+)?(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs\.?|₹)?\s*(?:(?:ka|ki)\s*)?(?:udhaar|credit)?$/i
    );

    if (!match) return null;

    const name = match[1]
      .trim()
      .replace(/\s+(?:ko|ka|ki)$/i, "");

    const amount = Number(match[2]);

    return name && Number.isFinite(amount) && amount > 0
      ? { customer_name: name, amount }
      : null;
  }

  async function saveCommand(text = command) {
    const parsed = parseCommand(text);

    if (!parsed) {
      setMessage('Try something like “Ramesh 500 udhaar”.');
      return;
    }

    try {
      setMessage("");

      const response = await fetch(`${API_URL}/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.detail || "Could not save transaction");
      }

      setCommand("");
      setMessage(
        `Added ${formatAmount(parsed.amount)} udhaar for ${parsed.customer_name}.`
      );

      await Promise.all([loadTransactions(), loadCustomers()]);

      if (selectedCustomer) {
        await loadCustomerHistory(selectedCustomer);
      }
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Could not save the transaction. Please try again.");
    }
  }

  async function deleteTransaction(transaction) {
    const transactionId = transaction.id ?? transaction._id;

    if (transactionId === undefined || transactionId === null) {
      setMessage("This transaction has no ID, so it cannot be deleted.");
      return;
    }

    const description = `${customerName(transaction)} — ${formatAmount(
      amountOf(transaction)
    )} ${isPayment(transaction) ? "payment" : "udhaar"}`;

    if (
      !window.confirm(
        `Delete this transaction?\n\n${description}\n\nThis cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setMessage("");

      const response = await fetch(
        `${API_URL}/transactions/${encodeURIComponent(transactionId)}`,
        { method: "DELETE" }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.detail || "Could not delete transaction.");
      }

      setMessage("Transaction deleted.");

      await Promise.all([loadTransactions(), loadCustomers()]);

      if (selectedCustomer) {
        await loadCustomerHistory(selectedCustomer);
      }
    } catch (error) {
      console.error("Delete transaction error:", error);
      setMessage(
        error.message || "Could not delete transaction. Please try again."
      );
    }
  }

  async function recordPayment() {
    const amount = Number(paymentAmount);

    if (!selectedCustomer) {
      setMessage("Select a customer first.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setMessage("Enter a valid payment amount.");
      return;
    }

    const customer = customers.find(
      (item) =>
        item.name?.trim().toLowerCase() ===
        selectedCustomer.trim().toLowerCase()
    );

    if (!customer) {
      setMessage("Could not find this customer. Please refresh and try again.");
      return;
    }

    const outstandingBalance = Math.max(
      0,
      Number(customer.total_udhaar) || 0
    );

    if (outstandingBalance <= 0) {
      setMessage("This customer has no outstanding balance.");
      return;
    }

    if (amount > outstandingBalance) {
      setMessage(
        `Payment cannot exceed the outstanding balance of ${formatAmount(
          outstandingBalance
        )}.`
      );
      return;
    }

    try {
      setIsSavingPayment(true);
      setMessage("");

      const response = await fetch(`${API_URL}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: selectedCustomer,
          amount,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof result.detail === "string"
            ? result.detail
            : "Could not record payment. Please try again."
        );
      }

      setPaymentAmount("");
      setMessage(
        `Recorded ${formatAmount(amount)} payment from ${selectedCustomer}.`
      );

      await Promise.all([loadTransactions(), loadCustomers()]);
      await loadCustomerHistory(selectedCustomer);
    } catch (error) {
      console.error("Payment error:", error);
      setMessage(error.message || "Could not record payment. Please try again.");
    } finally {
      setIsSavingPayment(false);
    }
  }

  function exportTransactionsToCSV() {
    if (transactions.length === 0) {
      setMessage("There are no transactions to export yet.");
      return;
    }

    const headers = ["Customer", "Type", "Amount (INR)", "Date"];

    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const rows = transactions.map((transaction) => [
      customerName(transaction),
      isPayment(transaction) ? "Payment received" : "Udhaar",
      amountOf(transaction),
      transaction.date ||
        transaction.created_at ||
        transaction.timestamp ||
        "",
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCSV).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `bolsaathi-ledger-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    setMessage("Ledger exported successfully.");
  }

  function startVoiceInput() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMessage(
        "Voice input is not supported in this browser. Please type your entry."
      );
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "hi-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      setMessage("Listening… Speak your transaction.");
    };

    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() || "";

      if (!spoken) {
        setMessage("I couldn't hear the transaction. Please try again.");
        return;
      }

      setCommand(spoken);
      setMessage(`Heard: “${spoken}”`);

      if (parseCommand(spoken)) {
        saveCommand(spoken);
      } else {
        setMessage(
          `Heard: “${spoken}”. Please check the text and tap Add entry.`
        );
      }
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      setMessage(
        "Voice input had a problem. Check microphone permission, or type your entry."
      );
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch (error) {
      console.error("Could not start speech recognition:", error);
      setIsListening(false);
      setMessage("Could not start voice input. Please try again.");
    }
  }

  const filteredCustomers = customers.filter((customer) =>
    customer.name
      .toLowerCase()
      .includes(customerSearch.trim().toLowerCase())
  );

  const selectedCustomerRecord = customers.find(
    (item) =>
      item.name?.trim().toLowerCase() ===
      selectedCustomer.trim().toLowerCase()
  );

  const selectedBalance = Math.max(
    0,
    Number(selectedCustomerRecord?.total_udhaar) || 0
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="BolSaathi home">
          <span className="brand-mark">ब</span>
          <span className="brand-name">
            Bol<span>Saathi</span>
          </span>
        </a>

        <div className="topbar-right">
          <span className="status-dot" />
          <span className="status-text">Your business ledger</span>
          <div className="profile-avatar">BS</div>
        </div>
      </header>

      <main className="dashboard">
        <section className="welcome-section">
          <div>
            <p className="eyebrow">YOUR DAILY BUSINESS SAATHI</p>
            <h1>
              Namaste! <span>What’s happening today?</span>
            </h1>
            <p className="welcome-description">
              Keep track of your udhaar, simply by speaking or typing.
            </p>
          </div>

          <div className="welcome-illustration" aria-hidden="true">
            <span className="illustration-sun">✦</span>
            <span className="illustration-circle circle-one" />
            <span className="illustration-circle circle-two" />
            <span className="illustration-shop">🏪</span>
          </div>
        </section>

        <section className="summary-grid" aria-label="Ledger summary">
          <article className="summary-card total-card">
            <div className="summary-top">
              <span className="summary-icon">₹</span>
              <span className="summary-label">Total udhaar</span>
            </div>
            <div className="summary-value">
              {formatAmount(Math.max(0, totalCredit))}
            </div>
            <p className="summary-note">Outstanding credit recorded</p>
          </article>

          <article className="summary-card count-card">
            <div className="summary-top">
              <span className="summary-icon">↗</span>
              <span className="summary-label">Entries recorded</span>
            </div>
            <div className="summary-value">{transactions.length}</div>
            <p className="summary-note">Transactions in your ledger</p>
          </article>
        </section>

        <section className="main-grid">
          <article className="voice-card">
            <div className="card-heading">
              <div>
                <p className="eyebrow">QUICK ENTRY</p>
                <h2>Record an udhaar</h2>
                <p className="card-description">
                  Speak naturally, or type the customer and amount.
                </p>
              </div>
              <span className="heading-emoji" aria-hidden="true">
                🎙️
              </span>
            </div>

            <button
              className={`mic-orb ${isListening ? "is-listening" : ""}`}
              type="button"
              onClick={startVoiceInput}
              aria-label={isListening ? "Stop listening" : "Start voice input"}
            >
              <span className="mic-symbol">{isListening ? "■" : "🎙"}</span>
            </button>

            <p className="mic-caption">
              {isListening ? "Listening… tap to stop" : "Tap to speak"}
            </p>

            <div className="voice-hint">
              <span className="hint-icon">✦</span>
              <span>
                Example: <strong>“Ramesh 500 udhaar”</strong>
              </span>
            </div>

            <div className="entry-divider">
              <span>OR TYPE YOUR ENTRY</span>
            </div>

            <form
              className="command-form"
              onSubmit={(event) => {
                event.preventDefault();
                saveCommand();
              }}
            >
              <input
                className="command-input"
                value={command}
                onChange={(event) => setCommand(event.target.value)}
                placeholder="e.g. Ramesh 500 udhaar"
                aria-label="Transaction command"
              />
              <button className="record-button" type="submit">
                Add entry <span aria-hidden="true">→</span>
              </button>
            </form>

            {message && (
              <div className="message-banner" role="status">
                {message}
              </div>
            )}
          </article>

          <article className="transactions-card">
            <div className="transactions-heading">
              <div>
                <p className="eyebrow">YOUR RECORDS</p>
                <h2>Recent entries</h2>
              </div>

              <div className="transactions-actions">
                <span className="entry-count">{transactions.length} total</span>
                <button
                  type="button"
                  className="record-button"
                  onClick={exportTransactionsToCSV}
                  disabled={transactions.length === 0}
                >
                  Export CSV
                </button>
              </div>
            </div>

            {isLoading ? (
              <div className="empty-state">
                <span className="empty-icon">⏳</span>
                <p>Loading your ledger…</p>
              </div>
            ) : transactions.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">📒</span>
                <h3>Your ledger is empty</h3>
                <p>Your new entries will appear here.</p>
              </div>
            ) : (
              <div className="transaction-list">
                {transactions.map((transaction, index) => (
                  <div
                    className="transaction-row"
                    key={transaction.id ?? transaction._id ?? index}
                  >
                    <div className="customer-avatar">
                      {customerName(transaction).charAt(0).toUpperCase()}
                    </div>

                    <div className="customer-details">
                      <strong>{customerName(transaction)}</strong>
                      <span>
                        {formatDate(
                          transaction.created_at ||
                            transaction.date ||
                            transaction.timestamp
                        )}
                      </span>
                    </div>

                    <div className="transaction-amount">
                      <strong>{formatAmount(amountOf(transaction))}</strong>
                      <span>
                        {isPayment(transaction)
                          ? "Payment received"
                          : "Udhaar"}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="history-close"
                      onClick={() => deleteTransaction(transaction)}
                      aria-label={`Delete transaction for ${customerName(
                        transaction
                      )}`}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="ledger-footer">
              <span className="ledger-lock">🔒</span>
              Your records are saved in your ledger.
            </div>
          </article>
        </section>

        <section className="customers-card">
          <div className="customers-heading">
            <div>
              <p className="eyebrow">CUSTOMER RECORDS</p>
              <h2>Customer-wise udhaar</h2>
            </div>
            <span className="entry-count">{customers.length} customers</span>
          </div>

          <input
            className="command-input customer-search"
            type="search"
            value={customerSearch}
            onChange={(event) => setCustomerSearch(event.target.value)}
            placeholder="Search customers by name…"
            aria-label="Search customers"
          />

          {filteredCustomers.length === 0 ? (
            <p className="customers-empty">
              {customers.length
                ? "No customers match your search."
                : "Customers will appear here after you record an udhaar entry."}
            </p>
          ) : (
            <div className="customers-list">
              {filteredCustomers.map((customer) => {
                const balance = Math.max(
                  0,
                  Number(customer.total_udhaar) || 0
                );

                return (
                  <button
                    type="button"
                    className={`customer-summary-row customer-select-button ${
                      selectedCustomer === customer.name ? "selected" : ""
                    }`}
                    key={customer.name}
                    onClick={() => loadCustomerHistory(customer.name)}
                  >
                    <div className="customer-avatar">
                      {customer.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="customer-details">
                      <strong>{customer.name}</strong>
                      <span>
                        {customer.transaction_count}{" "}
                        {customer.transaction_count === 1 ? "entry" : "entries"}
                      </span>
                    </div>

                    <div className="transaction-amount">
                      <strong>{formatAmount(balance)}</strong>
                      <span>
                        {balance > 0 ? "Outstanding udhaar" : "Fully paid"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {selectedCustomer && (
            <div className="customer-history">
              <div className="customers-heading">
                <div>
                  <p className="eyebrow">TRANSACTION HISTORY</p>
                  <h3>{selectedCustomer}</h3>
                  <p className="customers-empty">
                    Outstanding balance: <strong>{formatAmount(selectedBalance)}</strong>
                  </p>
                </div>

                <button
                  type="button"
                  className="history-close"
                  onClick={closeCustomerHistory}
                >
                  Close
                </button>
              </div>

              <form
                className="command-form payment-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  recordPayment();
                }}
              >
                <input
                  className="command-input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  max={selectedBalance}
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                  placeholder="Payment amount (₹)"
                  aria-label={`Payment amount from ${selectedCustomer}`}
                  disabled={selectedBalance <= 0 || isSavingPayment}
                />

                <button
                  className="record-button"
                  type="submit"
                  disabled={isSavingPayment || selectedBalance <= 0}
                >
                  {isSavingPayment
                    ? "Saving…"
                    : selectedBalance <= 0
                    ? "Fully paid"
                    : "Record payment"}
                </button>
              </form>

              {historyLoading ? (
                <p className="customers-empty">Loading transaction history…</p>
              ) : customerHistory.length === 0 ? (
                <p className="customers-empty">
                  No transactions found for this customer.
                </p>
              ) : (
                <div className="transaction-list">
                  {customerHistory.map((transaction, index) => (
                    <div
                      className="transaction-row"
                      key={transaction.id ?? transaction._id ?? index}
                    >
                      <div className="customer-details">
                        <strong>
                          {isPayment(transaction)
                            ? "Payment received"
                            : "Udhaar entry"}
                        </strong>
                        <span>
                          {formatDate(
                            transaction.created_at ||
                              transaction.date ||
                              transaction.timestamp
                          )}
                        </span>
                      </div>

                      <div className="transaction-amount">
                        <strong>{formatAmount(amountOf(transaction))}</strong>
                        <span>
                          {isPayment(transaction) ? "Payment" : "Udhaar"}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="history-close"
                        onClick={() => deleteTransaction(transaction)}
                        aria-label="Delete this transaction"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <footer className="app-footer">
          <span>Made for Bharat, with care.</span>
          <span>BolSaathi · Your business, your voice</span>
        </footer>
      </main>
    </div>
  );
}