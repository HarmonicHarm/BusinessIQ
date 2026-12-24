"use client";

import { useState } from "react";
import Forecast from "./Forecast";
import Insights from "./Insights";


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


const insightsRequiredColumns = [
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


// Format monetary values
function formatCurrency(value) {

  if (value == null) return "Unavailable";

  return `$${Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}


// Format percentage values
function formatPercentage(value) {

  if (value == null) return "Unavailable";

  return `${Number(value).toFixed(2)}%`;
}


// Reusable dataset preview table
function PreviewTable({ columns, rows }) {

  return (

    <div style={{ overflowX: "auto" }}>

      <table
        border="1"
        cellPadding="6"
        style={{ borderCollapse: "collapse" }}
      >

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


// Main application
export default function Home() {

  // ==========================================
  // DATASET STATE
  // ==========================================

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


  // ==========================================
  // ANALYSIS STATE
  // ==========================================

  const [analysis, setAnalysis] = useState(null);

  const [metrics, setMetrics] = useState(null);

  const [analysisLoading, setAnalysisLoading] =
    useState(false);

  const [analysisError, setAnalysisError] =
    useState(null);


  // Preserve generated reports between analyses
  const [forecastOpened, setForecastOpened] =
    useState(false);

  const [insightsOpened, setInsightsOpened] =
    useState(false);


  // ==========================================
  // AI MAPPING STATE
  // ==========================================

  const [mappings, setMappings] = useState([]);

  const [mappingLoading, setMappingLoading] =
    useState(false);

  const [mappingError, setMappingError] =
    useState(null);

  const [mappingsConfirmed, setMappingsConfirmed] =
    useState(false);


  // ==========================================
  // STANDARDIZATION STATE
  // ==========================================

  const [standardizedData, setStandardizedData] =
    useState(null);

  const [standardizing, setStandardizing] =
    useState(false);

  const [standardizationError, setStandardizationError] =
    useState(null);


  // ==========================================
  // CONFIGURATION
  // ==========================================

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


  // ==========================================
  // RESET FUNCTIONS
  // ==========================================

  function resetAnalysis() {

    setAnalysis(null);
    setMetrics(null);
    setAnalysisError(null);

    setForecastOpened(false);
    setInsightsOpened(false);
  }


  function resetConfirmation() {

    setMappingsConfirmed(false);
    setStandardizedData(null);
    setStandardizationError(null);
  }


  function resetDataset() {

    setDataset(null);
    setDatasetError(null);
    setMappings([]);
    setMappingError(null);

    resetAnalysis();
    resetConfirmation();
  }


  // ==========================================
  // EXAMPLE DATASET SELECTION
  // ==========================================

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

        throw new Error(
          "Unexpected dataset format."
        );

      }

      setDataset(result);

    } catch (error) {

      setDatasetError(error.message);
      setSelectedExample("");

    } finally {

      setDatasetLoading(false);

    }
  }


  // ==========================================
  // CSV UPLOAD
  // ==========================================

  function handleFileUpload(event) {

    const selectedFile = event.target.files[0];

    if (selectedFile) {

      resetDataset();

      setSelectedExample("");
      setFile(null);

      if (!selectedFile.name.toLowerCase().endsWith(".csv")) {

        setDatasetError(
          "Please select a CSV file."
        );

      } else if (selectedFile.size > 2000000) {

        setDatasetError(
          "The selected file exceeds the 2 MB limit."
        );

      } else if (selectedFile.size === 0) {

        setDatasetError(
          "The selected file is empty."
        );

      } else {

        setFile(selectedFile);

      }

    }

    event.target.value = "";
  }


  // ==========================================
  // MAPPING VALIDATION
  // ==========================================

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


  const missingInsightsColumns =
    insightsRequiredColumns.filter(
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


  // ==========================================
  // CREATE UPLOAD REQUEST
  // ==========================================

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


  // ==========================================
  // GENERATE AI COLUMN MAPPINGS
  // ==========================================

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

      if (response.status === 429) {

        throw new Error(
          "AI usage limit reached. Please try again later."
        );

      }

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


  // ==========================================
  // CONFIRM AND STANDARDIZE DATA
  // ==========================================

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


  // ==========================================
  // RUN BUSINESS ANALYSIS
  // ==========================================

  async function runAnalysis(type) {

    if (busy) return;

    setAnalysisError(null);

    // Check dataset selection
    if (!selectedExample && !file) {

      setAnalysis("noData");
      return;

    }

    // Uploaded data requires confirmed mappings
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

      setForecastOpened(true);

      setAnalysis("forecast");

      return;
    }


    // AI Insights
    if (type === "ai") {

      if (file && missingInsightsColumns.length > 0) {

        setAnalysis("missingInsightsColumns");
        return;

      }

      setInsightsOpened(true);

      setAnalysis("ai");

      return;
    }


    // Business Overview
    if (file && missingOverviewColumns.length > 0) {

      setAnalysis("missingOverviewColumns");
      return;

    }

    setAnalysis("overview");

    // Reuse existing overview results
    if (metrics) return;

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


  // ==========================================
  // USER INTERFACE
  // ==========================================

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
        autoComplete="off"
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

      {file && (
        <p>
          File size: {(file.size / 1024).toFixed(2)} KB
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


      {/* Example dataset preview */}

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


      {/* AI Data Standardization */}

      {file && (

        <section>

          <h2>AI Data Standardization</h2>

          <p>
            Gemini can identify and standardize your
            CSV column names.
          </p>

          <p>
            Column names are sent to Google Gemini.
            Please use non-sensitive data.
          </p>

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


      {/* Standardized dataset preview */}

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


          {/* Analysis compatibility */}

          <h3>Analysis Compatibility</h3>

          {missingOverviewColumns.length === 0 ? (

            <p style={{ color: "green" }}>
              ✓ Business Overview is available.
            </p>

          ) : (

            <p style={{ color: "red" }}>
              Business Overview requires:{" "}
              {missingOverviewColumns.join(", ")}
            </p>

          )}

          {missingForecastColumns.length === 0 ? (

            <p style={{ color: "green" }}>
              ✓ Sales Forecast columns are available.
            </p>

          ) : (

            <p style={{ color: "red" }}>
              Sales Forecast requires:{" "}
              {missingForecastColumns.join(", ")}
            </p>

          )}

          {missingInsightsColumns.length === 0 ? (

            <p style={{ color: "green" }}>
              ✓ AI Business Insights is available.
            </p>

          ) : (

            <p style={{ color: "red" }}>
              AI Insights requires:{" "}
              {missingInsightsColumns.join(", ")}
            </p>

          )}

          {!mappedColumns.includes("unit_cost") && (

            <p style={{ color: "darkorange" }}>
              Unit cost is missing. Profitability metrics
              will be unavailable.
            </p>

          )}

          {!mappedColumns.includes("product_name") &&
            !mappedColumns.includes("product_id") && (

              <p style={{ color: "darkorange" }}>
                Product information is missing.
                AI product-level analysis will be unavailable.
              </p>

            )}

          {!mappedColumns.includes("order_date") && (

            <p style={{ color: "darkorange" }}>
              Order dates are missing.
              Historical trend analysis will be unavailable.
            </p>

          )}

        </section>

      )}


      {/* Analysis selection */}

      <h2>Choose an Analysis</h2>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "10px"
        }}
      >

        <button
          disabled={busy}
          aria-pressed={analysis === "overview"}
          onClick={() => runAnalysis("overview")}
        >
          Business Overview
        </button>

        <button
          disabled={busy}
          aria-pressed={analysis === "forecast"}
          onClick={() => runAnalysis("forecast")}
        >
          Sales Forecast
        </button>

        <button
          disabled={busy}
          aria-pressed={analysis === "ai"}
          onClick={() => runAnalysis("ai")}
        >
          AI Insights
        </button>

      </div>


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

      {analysis === "missingInsightsColumns" && (

        <p style={{ color: "red" }}>
          AI Insights requires:{" "}
          {missingInsightsColumns.join(", ")}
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

      {forecastOpened && (

        <div hidden={analysis !== "forecast"}>

          <Forecast
            selectedExample={selectedExample}
            file={file}
            mappings={mappings}
          />

        </div>

      )}


      {/* AI Business Insights */}

      {insightsOpened && (

        <div hidden={analysis !== "ai"}>

          <Insights
            selectedExample={selectedExample}
            file={file}
            mappings={mappings}
          />

        </div>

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