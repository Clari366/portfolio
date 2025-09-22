import { useState, useEffect } from "react";
import axios from "axios";
import "./App.css";

function App() {
  const [expression, setExpression] = useState("");
  const [result, setResult] = useState("");
  const [history, setHistory] = useState([]);

  // Fetch history from backend
  useEffect(() => {
    axios.get("http://localhost:3001/api/history")
      .then(res => setHistory(res.data))
      .catch(err => console.error(err));
  }, []);

  const handleClick = (value) => {
    setExpression(prev => prev + value);
  };

  const handleClear = () => {
    setExpression("");
    setResult(""); 
  };

  const handleCalculate = () => {
    if (!expression) return;

    axios.post("http://localhost:3001/api/calc", { expression })
      .then(res => {
        setResult(res.data.result);
        return axios.get("http://localhost:3001/api/history");
      })
      .then(res => setHistory(res.data))
      .catch(() => setResult("Error"));
  };

  const handleClearHistory = () => {
    axios.delete("http://localhost:3001/api/history")
      .then(() => setHistory([]));
  };

  return (
    <div className="calculator">
      <div className="heading">🧮 CALCULATOR</div>

      <div className="display">
        {expression || "0"} {result !== "" && <span>= {result}</span>}
      </div>

      <div className="buttons">
        <button onClick={handleClear}>C</button>
        <button onClick={() => handleClick("(")}>(</button>
        <button onClick={() => handleClick(")")}>)</button>
        <button onClick={() => handleClick("/")}>/</button>

        <button onClick={() => handleClick("7")}>7</button>
        <button onClick={() => handleClick("8")}>8</button>
        <button onClick={() => handleClick("9")}>9</button>
        <button onClick={() => handleClick("*")}>*</button>

        <button onClick={() => handleClick("4")}>4</button>
        <button onClick={() => handleClick("5")}>5</button>
        <button onClick={() => handleClick("6")}>6</button>
        <button onClick={() => handleClick("-")}>-</button>

        <button onClick={() => handleClick("1")}>1</button>
        <button onClick={() => handleClick("2")}>2</button>
        <button onClick={() => handleClick("3")}>3</button>
        <button onClick={() => handleClick("+")}>+</button>

        <button onClick={() => handleClick("0")}>0</button>
        <button onClick={() => handleClick(".")}>.</button>
        <button onClick={handleCalculate}>=</button>
      </div>

      <div className="history">
        <h3>📝 History</h3>
        <button onClick={handleClearHistory}>Clear History</button>
        {history.length === 0 ? (
          <p>No history yet</p>
        ) : (
          history.map((item, index) => (
            <div key={index} className="history-item">
              {item.expression} = {item.result}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default App;
