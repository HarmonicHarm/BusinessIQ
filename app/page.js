"use client";
import { useState } from "react";

export default function Home() {
  const [data, setData] = useState("None");
  const [file, setFile] = useState("None");
  const [analysis, setAnalysis] = useState(null);
  const [metrics, setMetrics] = useState(null);
  function exdata(){
    setData("Example Dataset");
    setFile(null);
    setAnalysis(null);
  }
  async function runAnalysis(type) {
    if (data === "None") {
      setAnalysis("noData");
      return;
    }

    setAnalysis(type);

    if (type === "overview") {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const response = await fetch(`${apiUrl}/metrics`);

        if (!response.ok) {
          throw new Error("Failed to retrieve metrics");
        }

        const results = await response.json();
        setMetrics(results);
      } catch (error) {
        console.error(error);
        setMetrics(null);
        setAnalysis("error");
      }
    }
  }
  return (
    <main>
      <h1>BusinessIQ</h1>
      <h2>Select your Data</h2>
      <p>Choose an example dataset or upload your own</p>
      <button onClick={exdata}>Use Example Dataset</button>
      <label htmlFor="csvUpload">
        <button type="button" tabIndex={-1} style={{ pointerEvents: "none" }}>
          Upload Your Own
        </button>
      </label>

      <input
        id="csvUpload"
        type="file"
        accept=".csv"
        style={{ display: "none" }}
        onChange={(event) => {
          const selectedFile = event.target.files[0];

          if (selectedFile) {
            setFile(selectedFile);
            setData(selectedFile.name);
            setAnalysis(null);
          }
        }}
      />

      <p>Selected Dataset: {data}</p>
      <h2>Choose an Analysis</h2>

      <button onClick={() => runAnalysis("overview")}>
      Business Overview
      </button>

      <button onClick={() => runAnalysis("inventory")}>
      Inventory Analysis
      </button>

      <button onClick={() => runAnalysis("forecast")}>
      Sales Forecast
      </button>

      <button onClick={() => runsAnalysis("ai")}>
      AI Insights
      </button>

      <h2>Analysis Results</h2>

      {analysis === null && (
        <p>Select an analysis to see results.</p>
      )}

      {analysis === "noData" && (
        <p>Please select a dataset before running an analysis.</p>
      )}

      {analysis === "overview" && (
        <div>
          <h3>Business Overview</h3>

          {metrics ? (
            <div>
              <p>Revenue: ${metrics.revenue}</p>
              <p>Completed Orders: {metrics.completed_orders}</p>
              <p>COGS: ${metrics.cogs}</p>
              <p>Gross Profit: ${metrics.gross_profit}</p>
              <p>Gross Margin: {metrics.gross_margin}%</p>
              <p>Units Sold: {metrics.units_sold}</p>
            </div>
          ) : (
            <p>Loading metrics...</p>
          )}
        </div>
      )}

      {analysis === "inventory" && (
        <p>Inventory analysis will be implemented later.</p>
      )}

      {analysis === "forecast" && (
        <p>Sales forecasting will be implemented later.</p>
      )}

      {analysis === "ai" && (
        <p>AI insights will be implemented later.</p>
      )}
      
      {analysis === "error" && (
        <p>Could not connect to the analysis server.</p>
      )}
    </main>
  );
}