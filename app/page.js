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

const exampleDatasets = {
  coffee: {
    name: "Coffee & Tea",
    description: "2 products | 3 orders | 3 days of sales",
    defaultTable: "products"
  },
  electronics: {
    name: "Electronics Store",
    description:
      "20 products | 4,000 orders | January 2024 – December 2025",
    defaultTable: "transactions"
  }
};

export default function Home() {
  // Dataset state
  const [data, setData] = useState("None");
  const [file, setFile] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [selectedTable, setSelectedTable] = useState("products");
  const [selectedExample, setSelectedExample] = useState("");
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

  // Reset standardized data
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

  // Load selected example dataset
  async function exdata(example) {
    if (busy || !exampleDatasets[example]) return;

    const selected = exampleDatasets[example];

    setSelectedExample(example);
    setData(selected.name);
    setFile(null);
    setDataset(null);
    setMappings([]);
    setMappingError(null);
    setDatasetError(null);
    setDatasetLoading(true);
    setSelectedTable(selected.defaultTable);

    resetConfirmation();
    resetAnalysis();

    try {
      const response = await fetch(
        `${apiUrl}/dataset?example=${example}`
      );

      if (!response.ok) {
        throw new Error("Failed to retrieve example dataset");
      }

      const result = await response.json();

      if (!result[selected.defaultTable]) {
        throw new Error("Unexpected dataset format");
      }

      setDataset(result);

    } catch (error) {
      setDatasetError(error.message);
      setSelectedExample("");
      setData("None");
    } finally {
      setDatasetLoading(false);
    }
  }

  // Handle uploaded CSV
  function handleFileUpload(event) {
    const selectedFile = event.target.files[0];

    if (selectedFile) {
      setSelectedExample("");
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

  // Check Business Overview requirements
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

  // Generate AI column mapping suggestions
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

  // Run business analysis
  async function runAnalysis(type) {
    if (busy) return;

    resetAnalysis();

    // Check dataset selection
    if (!selectedExample && !file) {
      setAnalysis("noData");
      return;
    }

    // Check uploaded mappings
    if (file && !mappingsConfirmed) {
      setAnalysis("mappingRequired");
      return;
    }

    // Future analysis types
    if (type !== "overview") {
      setAnalysis(type);
      return;
    }

    // Check required columns
    if (file && missingOverviewColumns.length > 0) {
      setAnalysis("missingColumns");
      return;
    }

    setAnalysis("overview");
    setAnalysisLoading(true);

    try {
      let response;

      // Analyze selected example dataset
      if (selectedExample) {
        response = await fetch(
          `${apiUrl}/metrics?example=${selectedExample}`
        );
      }

      // Analyze uploaded dataset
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

      // Calculate average order value if missing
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

      <select
        value={selectedExample}
        disabled={busy}
        aria-label="Choose example dataset"
        onChange={(event) => exdata(event.target.value)}
      >
        <option value="" disabled>
          Choose Example Dataset
        </option>

        <option value="coffee">
          Coffee & Tea — 3 Orders
        </option>

        <option value="electronics">
          Electronics Store — 4,000 Orders
        </option>
      </select>

      {" "}

      <button
        type="button"
        disabled={busy}
        onClick={() => document.getElementById("csvUpload").click()}
      >
        Upload Your Own
      </button>

      <input
        id="csvUpload"
        type="file"
        accept=".csv"
        disabled={busy}
        style={{ display: "none" }}
        onChange={handleFileUpload}
      />

      <p>
        <strong>Selected Dataset:</strong> {data}
      </p>

      {selectedExample && (
        <p>
          {exampleDatasets[selectedExample].description}
        </p>
      )}

      {datasetLoading && (
        <p>Loading example dataset...</p>
      )}

      {datasetError && (
        <p style={{ color: "red" }}>
          {datasetError}
        </p>
      )}

      {/* Example dataset preview */}

      {selectedExample && dataset?.[selectedTable] && (
        <div>
          <h2>Dataset Preview</h2>

          {Object.keys(dataset).map((table) => (
            <button
              key={table}
              onClick={() => setSelectedTable(table)}
              disabled={busy}
            >
              {table} ({dataset[table].count.toLocaleString()})
            </button>
          ))}

          <p>
            Showing {dataset[selectedTable].rows.length} of{" "}
            {dataset[selectedTable].count.toLocaleString()} rows
          </p>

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

              {standardizationError && (
                <p role="alert" style={{ color: "red" }}>
                  {standardizationError}
                </p>
              )}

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
            {standardizedData.row_count.toLocaleString()} rows |{" "}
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

          {/* Analysis compatibility */}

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
            Completed Orders:{" "}
            {metrics.completed_orders.toLocaleString()}
          </p>

          <p>
            Units Sold:{" "}
            {metrics.units_sold.toLocaleString()}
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

      {/* Sales forecasting */}

      {analysis === "forecast" && (
        <p>Sales forecasting will be implemented next.</p>
      )}

      {/* AI insights */}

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