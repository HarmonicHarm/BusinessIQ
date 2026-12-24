"use client";

import { useState } from "react";
import Forecast from "./Forecast";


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


const forecastRequiredColumns = [
  "order_date",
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


function formatCurrency(value) {

  if (value == null) return "Unavailable";

  return `$${Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}


function formatPercentage(value) {

  if (value == null) return "Unavailable";

  return `${Number(value).toFixed(2)}%`;
}


// Reusable dataset preview table
function PreviewTable({ columns, rows }) {

  return (

    <div style={{ overflowX: "auto" }}>

      <table border="1" cellPadding="6">

        <thead>

          <tr>

            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}

          </tr>

        </thead>

        <tbody>

          {rows.map((row, index) => (

            <tr key={index}>

              {columns.map((column, i) => {

                const value = Array.isArray(row)
                  ? row[i]
                  : row[column];

                return (

                  <td key={column}>

                    {column === "order_date" &&
                    typeof value === "string"
                      ? value.split("T")[0]
                      : (value ?? "")}

                  </td>

                );

              })}

            </tr>

          ))}

        </tbody>

      </table>

    </div>

  );
}


export default function Home() {

  // Dataset state
  const [file, setFile] = useState(null);
  const [dataset, setDataset] = useState(null);

  const [selectedTable, setSelectedTable] =
    useState("products");

  const [selectedExample, setSelectedExample] =
    useState("");

  const [datasetLoading, setDatasetLoading] =
    useState(false);

  const [datasetError, setDatasetError] =
    useState(null);


  // Analysis state
  const [analysis, setAnalysis] = useState(null);
  const [metrics, setMetrics] = useState(null);

  const [analysisLoading, setAnalysisLoading] =
    useState(false);

  const [analysisError, setAnalysisError] =
    useState(null);


  // Mapping state
  const [mappings, setMappings] = useState([]);

  const [mappingLoading, setMappingLoading] =
    useState(false);

  const [mappingError, setMappingError] =
    useState(null);

  const [mappingsConfirmed, setMappingsConfirmed] =
    useState(false);


  // Standardization state
  const [standardizedData, setStandardizedData] =
    useState(null);

  const [standardizing, setStandardizing] =
    useState(false);

  const [standardizationError, setStandardizationError] =
    useState(null);


  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000";


  const data = selectedExample
    ? exampleDatasets[selectedExample].name
    : file?.name || "None";


  const busy =
    datasetLoading ||
    analysisLoading ||
    mappingLoading ||
    standardizing;


  // Reset analysis
  function resetAnalysis() {

    setAnalysis(null);
    setMetrics(null);
    setAnalysisError(null);
  }


  // Reset mapping confirmation
  function resetConfirmation() {

    setMappingsConfirmed(false);
    setStandardizedData(null);
    setStandardizationError(null);
  }


  // Reset dataset-related state
  function resetDataset() {

    setDataset(null);
    setDatasetError(null);
    setMappings([]);
    setMappingError(null);

    resetAnalysis();
    resetConfirmation();
  }


  // Load selected example
  async function exdata(example) {

    if (busy || !exampleDatasets[example]) return;

    const selected = exampleDatasets[example];

    resetDataset();

    setSelectedExample(example);
    setSelectedTable(selected.defaultTable);
    setFile(null);
    setDatasetLoading(true);

    try {

      const response = await fetch(
        `${apiUrl}/dataset?example=${example}`
      );

      if (!response.ok) {
        throw new Error(
          "Failed to retrieve example dataset."
        );
      }

      const result = await response.json();

      if (!result[selected.defaultTable]) {
        throw new Error("Unexpected dataset format.");
      }

      setDataset(result);

    } catch (error) {

      setDatasetError(error.message);
      setSelectedExample("");

    } finally {

      setDatasetLoading(false);

    }
  }


  // Upload CSV
  function handleFileUpload(event) {

    const selectedFile = event.target.files[0];

    if (selectedFile) {

      resetDataset();

      setSelectedExample("");
      setFile(selectedFile);
    }

    event.target.value = "";
  }


  // Mapping validation
  const mappedColumns = mappings
    .map((mapping) => mapping.standard_column)
    .filter((column) => column !== "unmapped");


  const duplicateColumns = [
    ...new Set(
      mappedColumns.filter(
        (column, index) =>
          mappedColumns.indexOf(column) !== index
      )
    )
  ];


  const mappingsValid =
    mappedColumns.length > 0 &&
    duplicateColumns.length === 0;


  const missingOverviewColumns =
    overviewRequiredColumns.filter(
      (column) => !mappedColumns.includes(column)
    );


  const missingForecastColumns =
    forecastRequiredColumns.filter(
      (column) => !mappedColumns.includes(column)
    );


  // Update individual mappings
  function updateMapping(index, newColumn) {

    resetConfirmation();
    resetAnalysis();

    setMappings((previous) =>
      previous.map((mapping, i) =>

        i === index
          ? {
              ...mapping,
              standard_column: newColumn
            }
          : mapping

      )
    );
  }


  // Create upload request
  function createFormData(includeMappings = true) {

    const formData = new FormData();

    formData.append("file", file);

    if (includeMappings) {

      formData.append(
        "mappings",
        JSON.stringify({ mappings })
      );

    }

    return formData;
  }


  // Generate Gemini mappings
  async function generateMappings() {

    if (!file || busy) return;

    resetConfirmation();
    resetAnalysis();

    setMappingLoading(true);
    setMappingError(null);
    setMappings([]);

    try {

      const response = await fetch(
        `${apiUrl}/suggest-mappings`,
        {
          method: "POST",
          body: createFormData(false)
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      if (
        !response.ok ||
        !Array.isArray(result?.mappings)
      ) {

        throw new Error(
          typeof result?.detail === "string"
            ? result.detail
            : "Unable to generate mappings."
        );

      }

      setMappings(result.mappings);

    } catch (error) {

      setMappingError(error.message);

    } finally {

      setMappingLoading(false);

    }
  }


  // Standardize uploaded dataset
  async function confirmMappings() {

    if (!file || !mappingsValid || busy) return;

    resetConfirmation();
    resetAnalysis();

    setStandardizing(true);

    try {

      const response = await fetch(
        `${apiUrl}/standardize`,
        {
          method: "POST",
          body: createFormData()
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      if (
        !response.ok ||
        !Array.isArray(result?.columns) ||
        !Array.isArray(result?.preview)
      ) {

        throw new Error(
          typeof result?.detail === "string"
            ? result.detail
            : "Unable to standardize dataset."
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


  // Run selected analysis
  async function runAnalysis(type) {

    if (busy) return;

    resetAnalysis();

    if (!selectedExample && !file) {

      setAnalysis("noData");
      return;

    }

    if (file && !mappingsConfirmed) {

      setAnalysis("mappingRequired");
      return;

    }

    // Sales Forecast
    if (type === "forecast") {

      if (file && missingForecastColumns.length > 0) {

        setAnalysis("missingForecastColumns");
        return;

      }

      // All datasets may attempt forecasting.
      // The backend determines historical coverage.
      setAnalysis("forecast");
      return;
    }

    // AI Insights
    if (type === "ai") {

      setAnalysis("ai");
      return;

    }

    // Business Overview
    if (file && missingOverviewColumns.length > 0) {

      setAnalysis("missingOverviewColumns");
      return;

    }

    setAnalysis("overview");
    setAnalysisLoading(true);

    try {

      let response;

      if (selectedExample) {

        response = await fetch(
          `${apiUrl}/metrics?example=${selectedExample}`
        );

      } else {

        response = await fetch(
          `${apiUrl}/analyze/overview`,
          {
            method: "POST",
            body: createFormData()
          }
        );

      }

      const result = await response
        .json()
        .catch(() => null);

      if (!response.ok || !result) {

        throw new Error(
          typeof result?.detail === "string"
            ? result.detail
            : "Unable to analyze dataset."
        );

      }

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

      setAnalysis("error");
      setAnalysisError(error.message);

    } finally {

      setAnalysisLoading(false);

    }
  }


  return (

    <main>

      <h1>BusinessIQ</h1>


      {/* Dataset selection */}

      <h2>Select your Data</h2>

      <p>
        Choose an example dataset or upload your own
      </p>

      <select
        value={selectedExample}
        disabled={busy}
        aria-label="Choose example dataset"
        onChange={(event) =>
          exdata(event.target.value)
        }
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
        onClick={() =>
          document.getElementById("csvUpload").click()
        }
      >
        Upload Your Own
      </button>

      <input
        type="file"
        id="csvUpload"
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
        <p>Loading dataset...</p>
      )}

      {datasetError && (
        <p role="alert" style={{ color: "red" }}>
          {datasetError}
        </p>
      )}


      {/* Example preview */}

      {selectedExample && dataset?.[selectedTable] && (

        <section>

          <h2>Dataset Preview</h2>

          {Object.keys(dataset).map((table) => (

            <button
              key={table}
              disabled={busy}
              onClick={() => setSelectedTable(table)}
            >
              {table} ({dataset[table].count.toLocaleString()})
            </button>

          ))}

          <p>
            Showing {dataset[selectedTable].rows.length} of{" "}
            {dataset[selectedTable].count.toLocaleString()} rows
          </p>

          <PreviewTable
            columns={dataset[selectedTable].columns}
            rows={dataset[selectedTable].rows}
          />

        </section>

      )}


      {/* AI data standardization */}

      {file && (

        <section>

          <h2>AI Data Standardization</h2>

          <button
            disabled={busy}
            onClick={generateMappings}
          >
            {mappingLoading
              ? "Analyzing columns..."
              : "Generate AI Mappings"}
          </button>

          {mappingError && (
            <p role="alert" style={{ color: "red" }}>
              {mappingError}
            </p>
          )}

          {mappings.length > 0 && (

            <div>

              <h3>Review Column Mappings</h3>

              <p>
                Review and correct the AI-generated suggestions.
              </p>

              <table border="1" cellPadding="6">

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
                          value={mapping.standard_column}
                          aria-label={
                            `Mapping for ${mapping.original_column}`
                          }
                          onChange={(event) =>
                            updateMapping(
                              index,
                              event.target.value
                            )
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

              <p>
                Mapped columns: {mappedColumns.length} of{" "}
                {mappings.length}
              </p>

              {duplicateColumns.length > 0 && (

                <p style={{ color: "red" }}>
                  Duplicate mappings:{" "}
                  {duplicateColumns.join(", ")}
                </p>

              )}

              {mappedColumns.length === 0 && (

                <p style={{ color: "red" }}>
                  Please map at least one column.
                </p>

              )}

              <button
                disabled={
                  busy ||
                  !mappingsValid ||
                  mappingsConfirmed
                }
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

        </section>

      )}


      {/* Standardized preview */}

      {mappingsConfirmed && standardizedData && (

        <section>

          <h2>Standardized Dataset Preview</h2>

          <p>
            Showing {standardizedData.preview.length} of{" "}
            {standardizedData.row_count.toLocaleString()} rows
            {" | "}
            {standardizedData.column_count} columns
          </p>

          <PreviewTable
            columns={standardizedData.columns}
            rows={standardizedData.preview}
          />

          <h3>Analysis Compatibility</h3>

          {missingOverviewColumns.length === 0 ? (

            <p style={{ color: "green" }}>
              Business Overview is available.
            </p>

          ) : (

            <p style={{ color: "red" }}>
              Business Overview requires:{" "}
              {missingOverviewColumns.join(", ")}
            </p>

          )}

          {missingForecastColumns.length === 0 ? (

            <p style={{ color: "green" }}>
              Sales Forecast columns are available.
              Historical coverage will be assessed
              when generating your forecast.
            </p>

          ) : (

            <p style={{ color: "red" }}>
              Sales Forecast requires:{" "}
              {missingForecastColumns.join(", ")}
            </p>

          )}

          {!mappedColumns.includes("unit_cost") && (

            <p style={{ color: "darkorange" }}>
              Unit cost is missing. Profitability metrics
              will be unavailable.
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

      {" "}

      <button
        disabled={busy}
        onClick={() => runAnalysis("forecast")}
      >
        Sales Forecast
      </button>

      {" "}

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
        <p>Please select a dataset first.</p>
      )}

      {analysis === "mappingRequired" && (

        <p style={{ color: "red" }}>
          Please generate and confirm your column mappings.
        </p>

      )}

      {analysis === "missingOverviewColumns" && (

        <p style={{ color: "red" }}>
          Business Overview requires:{" "}
          {missingOverviewColumns.join(", ")}
        </p>

      )}

      {analysis === "missingForecastColumns" && (

        <p style={{ color: "red" }}>
          Sales Forecast requires:{" "}
          {missingForecastColumns.join(", ")}
        </p>

      )}

      {analysisLoading && (
        <p>Analyzing your business data...</p>
      )}


      {/* Business Overview */}

      {analysis === "overview" && metrics && (

        <section>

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
            Cost of Goods Sold:{" "}
            {formatCurrency(metrics.cogs)}
          </p>

          <p>
            Gross Profit:{" "}
            {formatCurrency(metrics.gross_profit)}
          </p>

          <p>
            Gross Margin:{" "}
            {formatPercentage(metrics.gross_margin)}
          </p>

          {metrics.cogs == null && (

            <p style={{ color: "darkorange" }}>
              Include unit cost data to calculate profitability.
            </p>

          )}

        </section>

      )}


      {/* Sales Forecast */}

      {analysis === "forecast" && (

        <Forecast
          key={selectedExample || file?.name}
          selectedExample={selectedExample}
          file={file}
          mappings={mappings}
        />

      )}


      {/* AI Insights */}

      {analysis === "ai" && (
        <p>AI insights will be implemented later.</p>
      )}


      {/* Error handling */}

      {analysis === "error" && (

        <p role="alert" style={{ color: "red" }}>
          {analysisError || "Could not analyze dataset."}
        </p>

      )}

    </main>

  );
}