"use client";

import { useState } from "react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine
} from "recharts";


const scenarios = [
  {
    key: "conservative",
    name: "Conservative",
    color: "#dc2626"
  },
  {
    key: "expected",
    name: "Expected",
    color: "#2563eb"
  },
  {
    key: "optimistic",
    name: "Optimistic",
    color: "#16a34a"
  },
  {
    key: "trend",
    name: "Historical Trend",
    color: "#9333ea"
  }
];


const coverageColors = {
  "Very limited": "#dc2626",
  "Limited": "#ea580c",
  "Moderate": "#ca8a04",
  "Good": "#16a34a",
  "Extensive": "#15803d"
};


function formatCurrency(value) {

  if (value === null || value === undefined) {
    return "Unavailable";
  }

  return `$${Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}


function formatMonth(period) {

  if (!period) return "";

  const [year, month] = period.split("-");

  const date = new Date(
    Number(year),
    Number(month) - 1,
    1
  );

  return date.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric"
  });
}


export default function Forecast({
  selectedExample,
  file,
  mappings
}) {

  // Forecast settings
  const [months, setMonths] = useState("6");

  const [conservativeRate, setConservativeRate] =
    useState("-5");

  const [expectedRate, setExpectedRate] =
    useState("5");

  const [optimisticRate, setOptimisticRate] =
    useState("10");


  // Forecast results
  const [forecast, setForecast] = useState(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState(null);


  // Limited historical data handling
  const [warning, setWarning] = useState(null);

  const [acknowledged, setAcknowledged] =
    useState(false);

  const [monthlyEstimate, setMonthlyEstimate] =
    useState("");


  // Chart settings
  const [showHistory, setShowHistory] =
    useState(true);

  const [showTrend, setShowTrend] =
    useState(true);

  const [showTable, setShowTable] =
    useState(false);


  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000";


  // Reset generated results
  function clearResults() {

    setForecast(null);
    setWarning(null);
    setAcknowledged(false);
    setMonthlyEstimate("");
    setError(null);
    setShowTable(false);
  }


  // Reset all forecast settings
  function resetSettings() {

    setMonths("6");
    setConservativeRate("-5");
    setExpectedRate("5");
    setOptimisticRate("10");

    setShowHistory(true);
    setShowTrend(true);

    clearResults();
  }


  // Request forecasting results
  async function generateForecast(
    confirmLimitedData = false
  ) {

    if (loading) return;

    setError(null);

    const conservative = Number(conservativeRate);
    const expected = Number(expectedRate);
    const optimistic = Number(optimisticRate);

    if (
      conservative > expected ||
      expected > optimistic
    ) {

      setError(
        "Growth rates must increase from conservative to optimistic."
      );

      return;
    }

    if (confirmLimitedData && !acknowledged) {

      setError(
        "Please acknowledge the forecasting limitations."
      );

      return;
    }

    if (
      confirmLimitedData &&
      warning?.covered_months === 0 &&
      (
        monthlyEstimate.trim() === "" ||
        !Number.isFinite(Number(monthlyEstimate)) ||
        Number(monthlyEstimate) < 0
      )
    ) {

      setError(
        "Please enter a valid monthly revenue estimate."
      );

      return;
    }

    setLoading(true);

    try {

      const formData = new FormData();

      // Example dataset
      if (selectedExample) {

        formData.append("example", selectedExample);

      }

      // Uploaded dataset
      else if (file) {

        formData.append("file", file);

        formData.append(
          "mappings",
          JSON.stringify({ mappings })
        );

      }

      else {

        throw new Error("Please select a dataset.");

      }

      // Forecast assumptions
      formData.append("months", months);

      formData.append(
        "conservative_rate",
        conservativeRate
      );

      formData.append(
        "expected_rate",
        expectedRate
      );

      formData.append(
        "optimistic_rate",
        optimisticRate
      );

      // Limited-data confirmation
      if (confirmLimitedData) {

        formData.append("acknowledged", "true");

        if (warning?.covered_months === 0) {

          formData.append(
            "monthly_estimate",
            monthlyEstimate
          );

        }
      }

      const response = await fetch(
        `${apiUrl}/analyze/forecast`,
        {
          method: "POST",
          body: formData
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      if (!response.ok || !result) {

        throw new Error(
          typeof result?.detail === "string"
            ? result.detail
            : "Unable to generate forecast."
        );
      }

      // Backend requests disclaimer acknowledgement
      if (result.requires_confirmation) {

        setWarning(result);

        setMonthlyEstimate(
          String(result.suggested_revenue)
        );

        setAcknowledged(false);
        setForecast(null);

        return;
      }

      // Validate successful forecast response
      if (
        !Array.isArray(result.projections) ||
        !Array.isArray(result.history)
      ) {

        throw new Error(
          "Unexpected forecasting response."
        );
      }

      setWarning(null);
      setForecast(result);

    } catch (error) {

      setError(error.message);

    } finally {

      setLoading(false);

    }
  }


  // Determine available scenarios
  const availableScenarios = forecast
    ? scenarios.filter(
        (scenario) =>
          forecast.growth_rates[scenario.key] != null
      )
    : [];


  // Prepare historical and projected chart data
  let chartData = [];

  if (forecast) {

    const historicalData = forecast.history.map(
      (row) => ({
        period: row.period,
        historical: row.revenue
      })
    );

    const projectedData = forecast.projections.map(
      (row) => ({
        period: row.period,
        conservative: row.conservative,
        expected: row.expected,
        optimistic: row.optimistic,
        trend: row.trend
      })
    );

    if (showHistory && historicalData.length > 0) {

      const lastHistorical =
        historicalData[historicalData.length - 1];

      chartData = [
        ...historicalData.slice(0, -1),

        {
          ...lastHistorical,
          ...projectedData[0]
        },

        ...projectedData.slice(1)
      ];

    } else {

      chartData = projectedData;

    }
  }


  return (
    <section style={{ maxWidth: "1150px" }}>

      <h2>Sales Forecast</h2>

      <p>
        Explore how different monthly growth assumptions
        affect future revenue.
      </p>

      <h3>Forecast Settings</h3>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          clearResults();
          generateForecast(false);
        }}
      >

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "20px",
            marginBottom: "20px"
          }}
        >

          <label>
            Forecast Duration (Months)

            <br />

            <input
              type="number"
              min="1"
              max="24"
              step="1"
              required
              disabled={loading}
              value={months}
              onChange={(event) => {
                setMonths(event.target.value);
                clearResults();
              }}
            />

          </label>

          <label>
            Conservative Growth (%)

            <br />

            <input
              type="number"
              min="-100"
              max="100"
              step="0.1"
              required
              disabled={loading}
              value={conservativeRate}
              onChange={(event) => {
                setConservativeRate(event.target.value);
                clearResults();
              }}
            />

          </label>

          <label>
            Expected Growth (%)

            <br />

            <input
              type="number"
              min="-100"
              max="100"
              step="0.1"
              required
              disabled={loading}
              value={expectedRate}
              onChange={(event) => {
                setExpectedRate(event.target.value);
                clearResults();
              }}
            />

          </label>

          <label>
            Optimistic Growth (%)

            <br />

            <input
              type="number"
              min="-100"
              max="100"
              step="0.1"
              required
              disabled={loading}
              value={optimisticRate}
              onChange={(event) => {
                setOptimisticRate(event.target.value);
                clearResults();
              }}
            />

          </label>

        </div>

        <button type="submit" disabled={loading}>
          {loading
            ? "Processing..."
            : "Generate Forecast"}
        </button>

        {" "}

        <button
          type="button"
          onClick={resetSettings}
          disabled={loading}
        >
          Reset Settings
        </button>

      </form>


      {/* Limited-data disclaimer */}

      {warning && (

        <div
          role="alert"
          style={{
            marginTop: "25px",
            padding: "24px",
            border: "2px solid #dc2626",
            borderRadius: "12px",
            backgroundColor: "#fef2f2",
            color: "#7f1d1d"
          }}
        >

          <h2>⚠ Limited Historical Data</h2>

          <p>
            <strong>Data coverage:</strong>{" "}
            {warning.coverage}
          </p>

          <p>
            <strong>Observed calendar days:</strong>{" "}
            {warning.days}
          </p>

          <p>
            <strong>Covered months:</strong>{" "}
            {warning.covered_months}
          </p>

          <p>
            <strong>Observed revenue:</strong>{" "}
            {formatCurrency(warning.sample_revenue)}
          </p>

          <hr />

          <p>
            <strong>{warning.disclaimer}</strong>
          </p>

          <hr />

          <h3>Suggested Starting Revenue</h3>

          <p>
            {formatCurrency(warning.suggested_revenue)}
          </p>

          <p>
            Calculation method: {warning.baseline_method}
          </p>

          {warning.covered_months === 0 && (

            <div>

              <p>
                Average daily revenue × 30 days
              </p>

              <p>
                {formatCurrency(warning.sample_revenue)}
                {" ÷ "}
                {warning.days}
                {" × 30 = "}
                {formatCurrency(warning.suggested_revenue)}
              </p>

              <label>

                <strong>
                  Adjust starting monthly revenue ($)
                </strong>

                <br />

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={monthlyEstimate}
                  disabled={loading}
                  onChange={(event) => {
                    setMonthlyEstimate(event.target.value);
                    setAcknowledged(false);
                  }}
                  style={{
                    padding: "10px",
                    marginTop: "10px",
                    fontSize: "18px"
                  }}
                />

              </label>

            </div>

          )}

          <br />

          <label>

            <input
              type="checkbox"
              checked={acknowledged}
              disabled={loading}
              onChange={(event) =>
                setAcknowledged(event.target.checked)
              }
            />

            {" "}

            I understand that this forecast is based
            on limited historical data and may be
            significantly inaccurate.

          </label>

          <br />
          <br />

          <button
            type="button"
            disabled={!acknowledged || loading}
            onClick={() => generateForecast(true)}
          >
            {loading
              ? "Generating..."
              : "Proceed with Forecast"}
          </button>

          {" "}

          <button
            type="button"
            disabled={loading}
            onClick={clearResults}
          >
            Cancel
          </button>

        </div>

      )}


      {/* Error handling */}

      {error && (

        <p role="alert" style={{ color: "#dc2626" }}>
          {error}
        </p>

      )}


      {/* Forecast results */}

      {forecast && (

        <div>

          <h3>Historical Performance</h3>

          <div
            style={{
              borderLeft: `5px solid ${
                coverageColors[forecast.coverage] || "#64748b"
              }`,
              paddingLeft: "16px",
              marginBottom: "20px"
            }}
          >

            <p>
              <strong>Data Coverage: </strong>

              <span
                style={{
                  color: coverageColors[forecast.coverage],
                  fontWeight: "bold"
                }}
              >
                {forecast.coverage}
              </span>

            </p>

            <p>
              Observed calendar days: {forecast.days}
            </p>

            <p>
              Covered historical months:{" "}
              {forecast.covered_months}
            </p>

            <p>
              Historical monthly growth:{" "}
              {forecast.historical_monthly_growth != null
                ? `${forecast.historical_monthly_growth}%`
                : "Insufficient history"}
            </p>

            <p>
              Starting monthly revenue:{" "}
              {formatCurrency(forecast.starting_revenue)}
            </p>

            <p>
              Baseline method: {forecast.baseline_method}
            </p>

          </div>


          {/* Persistent disclaimer */}

          <div
            style={{
              padding: "15px",
              marginBottom: "25px",
              borderRadius: "8px",
              backgroundColor: forecast.limited_history
                ? "#fef2f2"
                : "#eff6ff",
              color: forecast.limited_history
                ? "#991b1b"
                : "#1e40af"
            }}
          >

            <strong>
              {forecast.limited_history
                ? "⚠ Limited Data Warning"
                : "Forecast Assumptions"}
            </strong>

            <p>{forecast.disclaimer}</p>

          </div>

          {forecast.excluded_current_month && (

            <p>
              The incomplete current calendar month
              was excluded.
            </p>

          )}


          {/* Scenario summary cards */}

          <h3>
            Projected Revenue —{" "}
            {forecast.forecast_months} Months
          </h3>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
              marginBottom: "30px"
            }}
          >

            {availableScenarios.map((scenario) => (

              <div
                key={scenario.key}
                style={{
                  padding: "20px",
                  border: `2px solid ${scenario.color}`,
                  borderRadius: "10px"
                }}
              >

                <h3 style={{ color: scenario.color }}>
                  {scenario.name}
                </h3>

                <p>
                  Monthly growth:{" "}
                  {forecast.growth_rates[scenario.key]}%
                </p>

                <p>Total projected revenue</p>

                <h2>
                  {formatCurrency(
                    forecast.cumulative_revenue[
                      scenario.key
                    ]
                  )}
                </h2>

                <p>Final month revenue</p>

                <strong>
                  {formatCurrency(
                    forecast.final_month_revenue[
                      scenario.key
                    ]
                  )}
                </strong>

              </div>

            ))}

          </div>


          {/* Revenue visualization */}

          <h3>Revenue Forecast Chart</h3>

          {forecast.history.length > 0 && (

            <label>

              <input
                type="checkbox"
                checked={showHistory}
                onChange={(event) =>
                  setShowHistory(event.target.checked)
                }
              />

              {" "}Show historical revenue

            </label>

          )}

          {"  "}

          {forecast.growth_rates.trend != null && (

            <label>

              <input
                type="checkbox"
                checked={showTrend}
                onChange={(event) =>
                  setShowTrend(event.target.checked)
                }
              />

              {" "}Show historical trend

            </label>

          )}

          <div
            style={{
              width: "100%",
              height: "440px",
              marginTop: "20px"
            }}
          >

            <ResponsiveContainer
              width="100%"
              height="100%"
            >

              <LineChart
                data={chartData}
                margin={{
                  top: 25,
                  right: 30,
                  left: 20,
                  bottom: 30
                }}
              >

                <CartesianGrid
                  strokeDasharray="3 3"
                  opacity={0.3}
                />

                <XAxis
                  dataKey="period"
                  tickFormatter={formatMonth}
                  angle={-35}
                  textAnchor="end"
                  height={75}
                  minTickGap={20}
                />

                <YAxis
                  width={90}
                  tickFormatter={(value) =>
                    `$${Number(value).toLocaleString("en-US")}`
                  }
                />

                <Tooltip
                  formatter={(value) =>
                    formatCurrency(value)
                  }
                  labelFormatter={formatMonth}
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    color: "#111827",
                    borderRadius: "8px"
                  }}
                />

                <Legend />

                <ReferenceLine
                  x={forecast.projections[0].period}
                  stroke="#888888"
                  strokeDasharray="5 5"
                  label={{
                    value: "Baseline",
                    position: "insideTopLeft"
                  }}
                />

                {showHistory &&
                  forecast.history.length > 0 && (

                    <Line
                      type="linear"
                      dataKey="historical"
                      name="Historical Revenue"
                      stroke="#64748b"
                      strokeWidth={3}
                      dot={{ r: 3 }}
                      activeDot={{ r: 6 }}
                    />

                  )}

                {availableScenarios
                  .filter(
                    (scenario) =>
                      scenario.key !== "trend" || showTrend
                  )
                  .map((scenario) => (

                    <Line
                      key={scenario.key}
                      type="linear"
                      dataKey={scenario.key}
                      name={scenario.name}
                      stroke={scenario.color}
                      strokeWidth={3}
                      strokeDasharray={
                        scenario.key === "trend"
                          ? "3 5"
                          : "6 3"
                      }
                      dot={{ r: 3 }}
                      activeDot={{ r: 6 }}
                    />

                  ))}

              </LineChart>

            </ResponsiveContainer>

          </div>


          {/* Forecast methodology */}

          <h3>How this forecast works</h3>

          <p>
            Revenue is projected using compound monthly
            growth based on the selected assumptions.
          </p>

          <p>
            Each month builds on the previous month's
            projected revenue.
          </p>

          {forecast.growth_rates.trend != null && (

            <p>
              The historical trend scenario uses the
              compound monthly growth rate calculated
              from the first and last covered months.
              It assumes that growth continues at the
              same rate.
            </p>

          )}

          <p>
            These scenarios do not account for seasonality,
            market changes or unexpected business events.
          </p>


          {/* Monthly projections table */}

          <button
            type="button"
            onClick={() => setShowTable(!showTable)}
          >
            {showTable
              ? "Hide Monthly Breakdown"
              : "Show Monthly Breakdown"}
          </button>

          {showTable && (

            <div style={{ overflowX: "auto" }}>

              <h3>Monthly Revenue Projections</h3>

              <table
                border="1"
                cellPadding="10"
                style={{
                  borderCollapse: "collapse",
                  width: "100%"
                }}
              >

                <thead>

                  <tr>

                    <th>Month</th>

                    {availableScenarios.map((scenario) => (

                      <th key={scenario.key}>
                        {scenario.name}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {forecast.projections
                    .slice(1)
                    .map((row) => (

                      <tr key={row.period}>

                        <td>
                          {formatMonth(row.period)}
                        </td>

                        {availableScenarios.map(
                          (scenario) => (

                            <td key={scenario.key}>
                              {formatCurrency(
                                row[scenario.key]
                              )}
                            </td>

                          )
                        )}

                      </tr>

                    ))}

                </tbody>

                <tfoot>

                  <tr>

                    <th>Total</th>

                    {availableScenarios.map((scenario) => (

                      <th key={scenario.key}>
                        {formatCurrency(
                          forecast.cumulative_revenue[
                            scenario.key
                          ]
                        )}
                      </th>

                    ))}

                  </tr>

                </tfoot>

              </table>

            </div>

          )}

        </div>

      )}

    </section>
  );
}