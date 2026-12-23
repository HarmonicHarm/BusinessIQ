"use client";

import { useState } from "react";

const standardColumns = [
  "product_id",
  "product_name",
  "unit_cost",
  "starting_stock",
  "order_id",
  "order_date",
  "status",
  "quantity",
  "unit_price",
  "unmapped"
];

const overviewRequiredColumns = [
  "order_id",
  "quantity",
  "unit_price",
  "status"
];

export default function Home() {
  // Dataset state
  const [data, setData] = useState("None");
  const [file, setFile] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [selectedTable, setSelectedTable] = useState("products");
  const [datasetLoading, setDatasetLoading] = useState(false);
  const [datasetError, setDatasetError] = useState(null);

  // Analysis state
  const [analysis, setAnalysis] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);

  // AI mapping state
  const [mappings, setMappings] = useState([]);
  const [mappingLoading, setMappingLoading] = useState(false);
  const [mappingError, setMappingError] = useState(null);
  const [mappingsConfirmed, setMappingsConfirmed] = useState(false);

  // Standardization state
  const [standardizedData, setStandardizedData] = useState(null);
  const [standardizing, setStandardizing] = useState(false);
  const [standardizationError, setStandardizationError] = useState(null);

  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  // Prevent changes while processing
  const busy =
    mappingLoading ||
    standardizing ||
    analysisLoading ||
    datasetLoading;

  // Reset analysis results
  function resetAnalysis() {
    setAnalysis(null);
    setMetrics(null);
    setAnalysisError(null);
  }

  // Reset confirmed mappings and standardized data
  function resetConfirmation() {
    setMappingsConfirmed(false);
    setStandardizedData(null);
    setStandardizationError(null);
  }

  // Format monetary values
  function formatCurrency(value) {
    if (value === null || value === undefined) {
      return "Unavailable";
    }

    return `$${Number(value).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }

  // Format percentages
  function formatPercentage(value) {
    if (value === null || value === undefined) {
      return "Unavailable";
    }

    return `${Number(value).toFixed(2)}%`;
  }

  // Load example dataset
  async function exdata() {
    if (busy) return;

    setData("Example Dataset");
    setFile(null);
    setDataset(null);
    setSelectedTable("products");
    setMappings([]);
    setMappingError(null);
    setDatasetError(null);
    setDatasetLoading(true);

    resetConfirmation();
    resetAnalysis();

    try {
      const response = await fetch(`${apiUrl}/dataset`);

      if (!response.ok) {
        throw new Error("Failed to retrieve example dataset");
      }

      const result = await response.json();

      setDataset(result);
    } catch (error) {
      setDatasetError(error.message);
    } finally {
      setDatasetLoading(false);
    }
  }

  // Extract mapped columns
  const mappedColumns = mappings
    .map((mapping) => mapping.standard_column)
    .filter((column) => column !== "unmapped");

  // Identify duplicate mappings
  const duplicateColumns = [
    ...new Set(
      mappedColumns.filter(
        (column, index) => mappedColumns.indexOf(column) !== index
      )
    )
  ];

  // Validate mappings
  const mappingsValid =
    mappedColumns.length > 0 && duplicateColumns.length === 0;

  // Identify missing Business Overview columns
  const missingOverviewColumns = overviewRequiredColumns.filter(
    (column) => !mappedColumns.includes(column)
  );

  // Update individual mappings
  function updateMapping(index, newColumn) {
    resetConfirmation();
    resetAnalysis();

    setMappings((previous) =>
      previous.map((mapping, i) =>
        i === index
          ? { ...mapping, standard_column: newColumn }
          : mapping
      )
    );
  }

  // Generate AI mapping suggestions
  async function generateMappings() {
    if (!file || busy) return;

    resetConfirmation();
    resetAnalysis();

    setMappingLoading(true);
    setMappingError(null);
    setMappings([]);

    try {
      const formData = new FormData();

      formData.append("file", file);

      const response = await fetch(`${apiUrl}/suggest-mappings`, {
        method: "POST",
        body: formData,
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !Array.isArray(result?.mappings)) {
        throw new Error(
          typeof result?.detail === "string"
            ? result.detail
            : "Unable to generate AI mappings"
        );
      }

      setMappings(result.mappings);

    } catch (error) {
      setMappingError(error.message);
    } finally {
      setMappingLoading(false);
    }
  }

  // Confirm mappings and standardize uploaded data
  async function confirmMappings() {
    if (!mappingsValid || !file || busy) return;

    setStandardizing(true);

    resetConfirmation();
    resetAnalysis();

    try {
      const formData = new FormData();

      formData.append("file", file);
      formData.append("mappings", JSON.stringify({ mappings }));

      const response = await fetch(`${apiUrl}/standardize`, {
        method: "POST",
        body: formData,
      });

      const result = await response.json().catch(() => null);

      if (
        !response.ok ||
        !Array.isArray(result?.preview) ||
        !Array.isArray(result?.columns)
      ) {
        throw new Error(
          typeof result?.detail === "string"
            ? result.detail
            : "Failed to standardize dataset"
        );
      }

      setStandardizedData(result);
      setMappingsConfirmed(true);

    } catch (error) {
      setStandardizationError(error.message);
    } finally {
      setStandardizing(false);
    }
  }

  // Analyze example or uploaded datasets
  async function runAnalysis(type) {
    if (busy) return;

    resetAnalysis();

    // Ensure a dataset has been selected
    if (data === "None") {
      setAnalysis("noData");
      return;
    }

    // Ensure uploaded mappings are confirmed
    if (file && !mappingsConfirmed) {
      setAnalysis("mappingRequired");
      return;
    }

    // Future analysis types
    if (type !== "overview") {
      setAnalysis(type);
      return;
    }

    // Check minimum Business Overview requirements
    if (file && missingOverviewColumns.length > 0) {
      setAnalysis("missingColumns");
      return;
    }

    setAnalysis("overview");
    setAnalysisLoading(true);

    try {
      let response;

      // Example dataset uses PostgreSQL
      if (!file) {
        response = await fetch(`${apiUrl}/metrics`);
      }

      // Uploaded dataset uses Pandas
      else {
        const formData = new FormData();

        formData.append("file", file);
        formData.append("mappings", JSON.stringify({ mappings }));

        response = await fetch(`${apiUrl}/analyze/overview`, {
          method: "POST",
          body: formData,
        });
      }

      const result = await response.json().catch(() => null);

      if (!response.ok || !result) {
        throw new Error(
          typeof result?.detail === "string"
            ? result.detail
            : "Failed to analyze dataset"
        );
      }

      // Calculate AOV for example datasets if not provided
      const averageOrderValue =
        result.average_order_value ??
        (
          result.completed_orders > 0
            ? result.revenue / result.completed_orders
            : null
        );

      setMetrics({
        ...result,
        average_order_value: averageOrderValue
      });

    } catch (error) {
      setAnalysisError(error.message);
      setAnalysis("error");
      setMetrics(null);
    } finally {
      setAnalysisLoading(false);
    }
  }

  return (
    <main>
      <h1>BusinessIQ</h1>

      {/* Dataset selection */}

      <h2>Select your Data</h2>

      <p>Choose an example dataset or upload your own</p>

      <button
        onClick={exdata}
        disabled={busy}
      >
        Use Example Dataset
      </button>

      <label htmlFor="csvUpload">
        <button
          type="button"
          tabIndex={-1}
          disabled={busy}
          style={{ pointerEvents: "none" }}
        >
          Upload Your Own
        </button>
      </label>

      <input
        id="csvUpload"
        type="file"
        accept=".csv"
        disabled={busy}
        style={{ display: "none" }}
        onChange={(event) => {
          const selectedFile = event.target.files[0];

          if (selectedFile) {
            setFile(selectedFile);
            setData(selectedFile.name);
            setMappings([]);
            setMappingError(null);
            setDataset(null);
            setDatasetError(null);

            resetConfirmation();
            resetAnalysis();
          }

          event.target.value = "";
        }}
      />

      <p>Selected Dataset: {data}</p>

      {datasetLoading && (
        <p>Loading example dataset...</p>
      )}

      {datasetError && (
        <p style={{ color: "red" }}>
          {datasetError}
        </p>
      )}

      {/* Example dataset preview */}

      {data === "Example Dataset" && dataset && (
        <div>
          <h2>Dataset Preview</h2>

          {Object.keys(dataset).map((table) => (
            <button
              key={table}
              onClick={() => setSelectedTable(table)}
            >
              {table} ({dataset[table].count})
            </button>
          ))}

          <div style={{ overflowX: "auto" }}>
            <table border="1">
              <thead>
                <tr>
                  {dataset[selectedTable].columns.map((column) => (
                    <th key={column}>
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {dataset[selectedTable].rows.map((row, index) => (
                  <tr key={index}>
                    {row.map((value, i) => (
                      <td key={i}>{value}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* AI data standardization */}

      {file && (
        <div>
          <h2>AI Data Standardization</h2>

          <button
            onClick={generateMappings}
            disabled={busy}
          >
            {mappingLoading
              ? "Analyzing columns..."
              : "Generate AI Mappings"}
          </button>

          {mappingError && (
            <p style={{ color: "red" }}>
              {mappingError}
            </p>
          )}

          {/* Editable mapping table */}

          {mappings.length > 0 && (
            <div>
              <h3>Review Column Mappings</h3>

              <p>
                Review and correct the AI-generated suggestions.
              </p>

              <table border="1">
                <thead>
                  <tr>
                    <th>Original Column</th>
                    <th>Standard Column</th>
                  </tr>
                </thead>

                <tbody>
                  {mappings.map((mapping, index) => (
                    <tr key={mapping.original_column}>
                      <td>{mapping.original_column}</td>

                      <td>
                        <select
                          disabled={busy}
                          aria-label={`Mapping for ${mapping.original_column}`}
                          value={mapping.standard_column}
                          onChange={(event) =>
                            updateMapping(index, event.target.value)
                          }
                        >
                          {standardColumns.map((column) => (
                            <option
                              key={column}
                              value={column}
                            >
                              {column}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Mapping summary */}

              <p>
                Mapped columns: {mappedColumns.length} of{" "}
                {mappings.length}
              </p>

              {/* Duplicate mapping validation */}

              {duplicateColumns.length > 0 && (
                <p style={{ color: "red" }}>
                  Duplicate mappings: {duplicateColumns.join(", ")}
                </p>
              )}

              {/* Empty mapping validation */}

              {mappedColumns.length === 0 && (
                <p style={{ color: "red" }}>
                  Please map at least one column.
                </p>
              )}

              {/* Mapping confirmation */}

              <button
                disabled={busy || !mappingsValid || mappingsConfirmed}
                onClick={confirmMappings}
              >
                {standardizing
                  ? "Standardizing Data..."
                  : mappingsConfirmed
                    ? "Mappings Confirmed"
                    : "Confirm Mappings"}
              </button>

              {/* Standardization errors */}

              {standardizationError && (
                <p role="alert" style={{ color: "red" }}>
                  {standardizationError}
                </p>
              )}

              {/* Confirmation success */}

              {mappingsConfirmed && (
                <p style={{ color: "green" }}>
                  Column mappings confirmed successfully.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Standardized dataset preview */}

      {mappingsConfirmed && standardizedData && (
        <section>
          <h2>Standardized Dataset Preview</h2>

          <p>
            Showing {standardizedData.preview.length} of{" "}
            {standardizedData.row_count} rows |{" "}
            {standardizedData.column_count} columns
          </p>

          <div style={{ overflowX: "auto" }}>
            <table border="1">
              <thead>
                <tr>
                  {standardizedData.columns.map((column) => (
                    <th key={column}>
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {standardizedData.preview.map((row, index) => (
                  <tr key={index}>
                    {standardizedData.columns.map((column) => (
                      <td key={column}>
                        {column === "order_date" &&
                        typeof row[column] === "string"
                          ? row[column].split("T")[0]
                          : (row[column] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Business Overview compatibility */}

          <h3>Analysis Compatibility</h3>

          {missingOverviewColumns.length === 0 ? (
            <p style={{ color: "green" }}>
              Business Overview is available.
            </p>
          ) : (
            <p style={{ color: "red" }}>
              Business Overview requires additional columns:{" "}
              {missingOverviewColumns.join(", ")}
            </p>
          )}

          {!mappedColumns.includes("unit_cost") && (
            <p style={{ color: "darkorange" }}>
              Unit cost is missing. Profitability metrics will
              be unavailable.
            </p>
          )}
        </section>
      )}

      {/* Analysis selection */}

      <h2>Choose an Analysis</h2>

      <button
        disabled={busy}
        onClick={() => runAnalysis("overview")}
      >
        Business Overview
      </button>

      <button
        disabled={busy}
        onClick={() => runAnalysis("inventory")}
      >
        Inventory Analysis
      </button>

      <button
        disabled={busy}
        onClick={() => runAnalysis("forecast")}
      >
        Sales Forecast
      </button>

      <button
        disabled={busy}
        onClick={() => runAnalysis("ai")}
      >
        AI Insights
      </button>

      {/* Analysis results */}

      <h2>Analysis Results</h2>

      {analysis === null && (
        <p>Select an analysis to see results.</p>
      )}

      {analysis === "noData" && (
        <p>Please select a dataset before running an analysis.</p>
      )}

      {analysis === "mappingRequired" && (
        <p style={{ color: "red" }}>
          Please generate and confirm your column mappings before
          running an analysis.
        </p>
      )}

      {analysis === "missingColumns" && (
        <p style={{ color: "red" }}>
          Missing required columns:{" "}
          {missingOverviewColumns.join(", ")}
        </p>
      )}

      {analysisLoading && (
        <p>Analyzing your business data...</p>
      )}

      {/* Business Overview results */}

      {analysis === "overview" && metrics && (
        <div>
          <h3>Business Overview</h3>

          <p>Dataset: {data}</p>

          <h4>Sales Performance</h4>

          <p>
            Revenue: {formatCurrency(metrics.revenue)}
          </p>

          <p>
            Completed Orders: {metrics.completed_orders}
          </p>

          <p>
            Units Sold: {metrics.units_sold}
          </p>

          <p>
            Average Order Value:{" "}
            {formatCurrency(metrics.average_order_value)}
          </p>

          <h4>Profitability</h4>

          <p>
            Cost of Goods Sold: {formatCurrency(metrics.cogs)}
          </p>

          <p>
            Gross Profit: {formatCurrency(metrics.gross_profit)}
          </p>

          <p>
            Gross Margin: {formatPercentage(metrics.gross_margin)}
          </p>

          {metrics.cogs == null && (
            <p style={{ color: "darkorange" }}>
              Include unit cost data to calculate profitability.
            </p>
          )}
        </div>
      )}

      {/* Future analysis features */}

      {analysis === "inventory" && (
        <p>Inventory analysis will be implemented later.</p>
      )}

      {analysis === "forecast" && (
        <p>Sales forecasting will be implemented later.</p>
      )}

      {analysis === "ai" && (
        <p>AI insights will be implemented later.</p>
      )}

      {/* Analysis errors */}

      {analysis === "error" && (
        <p role="alert" style={{ color: "red" }}>
          {analysisError || "Could not analyze the dataset."}
        </p>
      )}
    </main>
  );
}