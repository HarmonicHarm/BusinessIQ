"use client";

import { useState } from "react";


// ==========================================
// PRIORITY COLOURS
// ==========================================

const priorityColors = {

  High: {
    background: "#fee2e2",
    color: "#991b1b"
  },

  Medium: {
    background: "#fef3c7",
    color: "#92400e"
  },

  Low: {
    background: "#dcfce7",
    color: "#166534"
  }

};


// ==========================================
// SUGGESTED BUSINESS QUESTIONS
// ==========================================

const suggestedQuestions = [

  "Which products should I prioritize to increase gross profit?",

  "What are the biggest risks facing my business?",

  "How can I improve my profit margins?",

  "Which products are underperforming?",

  "What opportunities for revenue growth exist?",

  "What should my business focus on over the next 90 days?"

];


// ==========================================
// SHARED STYLING
// ==========================================

const sectionStyle = {
  border: "1px solid #94a3b8",
  borderRadius: "10px",
  padding: "18px",
  marginBottom: "16px"
};

const summaryStyle = {
  cursor: "pointer",
  fontSize: "19px",
  fontWeight: "bold"
};

const cardStyle = {
  padding: "18px",
  marginTop: "15px",
  border: "1px solid #cbd5e1",
  borderRadius: "8px"
};

const evidenceStyle = {
  padding: "12px",
  backgroundColor: "#eff6ff",
  color: "#1e3a8a",
  borderRadius: "6px",
  marginTop: "12px"
};


// ==========================================
// PRIORITY AND SEVERITY BADGES
// ==========================================

function Badge({ value }) {

  const colors = priorityColors[value] || {
    background: "#e2e8f0",
    color: "#334155"
  };

  return (

    <span
      style={{
        display: "inline-block",
        padding: "5px 12px",
        borderRadius: "20px",
        fontSize: "13px",
        fontWeight: "bold",
        backgroundColor: colors.background,
        color: colors.color
      }}
    >
      {value}
    </span>

  );

}


// ==========================================
// SUPPORTING EVIDENCE
// ==========================================

function Evidence({ text }) {

  if (!text) return null;

  return (

    <div style={evidenceStyle}>

      <strong>Supporting Evidence</strong>

      <p style={{ marginBottom: 0 }}>
        {text}
      </p>

    </div>

  );

}


// ==========================================
// MAIN AI INSIGHTS COMPONENT
// ==========================================

export default function Insights({

  selectedExample,
  file,
  mappings

}) {


  // ==========================================
  // REACT STATE
  // ==========================================

  const [question, setQuestion] =
    useState("");

  const [
    submittedQuestion,
    setSubmittedQuestion
  ] = useState("");

  const [report, setReport] =
    useState(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState(null);

  const [consent, setConsent] =
    useState(false);


  // PDF generation state

  const [exporting, setExporting] =
    useState(false);

  const [pdfError, setPdfError] =
    useState("");


  // ==========================================
  // API CONFIGURATION
  // ==========================================

  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000";


  // ==========================================
  // GENERATE AI INSIGHTS
  // ==========================================

  async function generateInsights(event) {

    event.preventDefault();

    if (loading || exporting) return;

    setError(null);

    setPdfError("");


    // Validate dataset

    if (!selectedExample && !file) {

      setError("Please select a dataset.");

      return;

    }


    // Require consent for uploaded data

    if (file && !consent) {

      setError(
        "Please acknowledge the data privacy notice."
      );

      return;

    }


    // Validate question

    const currentQuestion =
      question.trim();

    if (currentQuestion.length > 500) {

      setError(
        "Your question must be 500 characters or fewer."
      );

      return;

    }


    setLoading(true);

    setReport(null);


    try {

      const formData = new FormData();


      // Example dataset

      if (selectedExample) {

        formData.append(
          "example",
          selectedExample
        );

      }


      // Uploaded CSV

      else {

        formData.append(
          "file",
          file
        );

        formData.append(
          "mappings",
          JSON.stringify({ mappings })
        );

        formData.append(
          "ai_consent",
          "true"
        );

      }


      // Optional business question

      if (currentQuestion) {

        formData.append(
          "question",
          currentQuestion
        );

      }


      // Send request to FastAPI

      const response = await fetch(

        `${apiUrl}/analyze/insights`,

        {
          method: "POST",
          body: formData
        }

      );


      const result = await response
        .json()
        .catch(() => null);


      // Handle rate limiting

      if (response.status === 429) {

        throw new Error(
          "AI usage limit reached. Please try again later. " +
          "Business Overview and Sales Forecast remain available."
        );

      }


      // Handle API errors

      if (!response.ok) {

        throw new Error(

          typeof result?.detail === "string"

            ? result.detail

            : "Unable to generate AI insights."

        );

      }


      // Validate report structure

      if (

        !result?.executive_summary ||

        !Array.isArray(result.key_findings) ||

        !Array.isArray(result.risks) ||

        !Array.isArray(result.recommendations) ||

        !Array.isArray(result.limitations)

      ) {

        throw new Error(
          "The AI returned an incomplete business report."
        );

      }


      // Store the generated report

      setSubmittedQuestion(
        currentQuestion
      );

      setReport(result);


    } catch (error) {

      setError(error.message);

    } finally {

      setLoading(false);

    }

  }


  // ==========================================
  // RESET REPORT
  // ==========================================

  function clearReport() {

    setQuestion("");

    setSubmittedQuestion("");

    setReport(null);

    setError(null);

    setPdfError("");

    setConsent(false);

  }


  // ==========================================
  // SORT RECOMMENDATIONS AND RISKS
  // ==========================================

  const priorityOrder = {

    High: 1,
    Medium: 2,
    Low: 3

  };


  const sortedRecommendations = report

    ? [...report.recommendations].sort(

        (a, b) =>

          priorityOrder[a.priority] -
          priorityOrder[b.priority]

      )

    : [];


  const sortedRisks = report

    ? [...report.risks].sort(

        (a, b) =>

          priorityOrder[a.severity] -
          priorityOrder[b.severity]

      )

    : [];


  // ==========================================
  // DOWNLOAD PDF REPORT
  // ==========================================

  async function downloadReport() {

    if (!report || exporting) return;

    setExporting(true);

    setPdfError("");


    try {

      // Load the PDF library only when needed

      const { downloadInsightsPdf } =
        await import("./insightsPdf");


      // Determine dataset name

      const datasetName =

        selectedExample === "coffee"

          ? "Coffee & Tea"

          : selectedExample === "electronics"

            ? "Electronics Store"

            : "Uploaded Dataset";


      // Generate PDF using existing results

      await downloadInsightsPdf(

        {

          ...report,

          risks: sortedRisks,

          recommendations:
            sortedRecommendations

        },

        submittedQuestion,

        datasetName

      );


    } catch (error) {

      console.error(
        "PDF export failed",
        error?.name
      );

      setPdfError(
        "Unable to generate the PDF. Please try again."
      );

    } finally {

      setExporting(false);

    }

  }


  // ==========================================
  // USER INTERFACE
  // ==========================================

  return (

    <section
      style={{
        maxWidth: "1100px",
        lineHeight: "1.6"
      }}
    >

      <h2>AI Business Insights</h2>

      <p>
        Discover business trends, identify risks and
        receive actionable recommendations based on
        your sales data.
      </p>


      {/* Business question */}

      <form onSubmit={generateInsights}>

        <label htmlFor="businessQuestion">

          <strong>
            Ask a question about your business (optional)
          </strong>

        </label>

        <br />

        <textarea

          id="businessQuestion"

          rows={4}

          maxLength={500}

          disabled={loading}

          value={question}

          placeholder={
            "Example: Which products should I focus on " +
            "to increase profitability?"
          }

          onChange={(event) =>
            setQuestion(event.target.value)
          }

          style={{
            width: "100%",
            maxWidth: "850px",
            padding: "14px",
            borderRadius: "8px",
            marginTop: "10px",
            fontSize: "16px",
            boxSizing: "border-box",
            resize: "vertical"
          }}

        />

        <p style={{ fontSize: "14px" }}>
          {question.length}/500 characters
        </p>

        <p>
          Leave the question blank to receive a general
          business report.
        </p>


        {/* Suggested questions */}

        <details style={{ marginBottom: "20px" }}>

          <summary style={{ cursor: "pointer" }}>
            Suggested Questions
          </summary>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "8px",
              marginTop: "12px"
            }}
          >

            {suggestedQuestions.map((suggestion) => (

              <button

                key={suggestion}

                type="button"

                disabled={loading}

                onClick={() =>
                  setQuestion(suggestion)
                }

                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  cursor: "pointer"
                }}

              >
                {suggestion}
              </button>

            ))}

          </div>

        </details>


        {/* Privacy notice */}

        <div
          style={{
            backgroundColor: "#eff6ff",
            color: "#1e3a8a",
            padding: "15px",
            borderRadius: "8px",
            marginBottom: "20px"
          }}
        >

          <strong>AI Data Privacy</strong>

          <p>
            BusinessIQ sends calculated business statistics,
            product names and your optional question to
            Google Gemini to generate this report.
          </p>

          <p>
            Do not include personal, confidential or
            sensitive information. This application uses
            Gemini&apos;s free API tier, where submitted
            information may be used to improve Google products.
          </p>

          {file && (

            <label>

              <input

                type="checkbox"

                checked={consent}

                disabled={loading}

                onChange={(event) =>
                  setConsent(event.target.checked)
                }

              />

              {" "}

              I confirm that my data contains no sensitive,
              confidential or personal information and agree
              to send aggregated statistics to Gemini.

            </label>

          )}

        </div>


        {/* Generate report */}

        <button

          type="submit"

          disabled={
            loading ||
            exporting ||
            Boolean(file && !consent)
          }

          style={{
            padding: "12px 22px",
            fontWeight: "bold",
            borderRadius: "8px",
            cursor: loading ? "wait" : "pointer"
          }}

        >

          {loading

            ? "Generating AI Insights..."

            : report

              ? "Regenerate AI Insights"

              : "Generate AI Insights"}

        </button>

        {" "}


        {/* Clear report */}

        <button

          type="button"

          disabled={loading || exporting}

          onClick={clearReport}

          style={{
            padding: "12px 20px",
            borderRadius: "8px"
          }}

        >
          Clear
        </button>

      </form>


      {/* Loading indicator */}

      {loading && (

        <div

          role="status"

          style={{
            marginTop: "25px",
            padding: "20px",
            border: "1px solid #94a3b8",
            borderRadius: "10px"
          }}

        >

          <h3>Analyzing your business...</h3>

          <p>
            Calculating financial metrics, evaluating
            business performance and generating
            recommendations.
          </p>

          <p>
            This may take a few moments.
          </p>

        </div>

      )}


      {/* Error handling */}

      {error && (

        <div

          role="alert"

          style={{
            marginTop: "20px",
            backgroundColor: "#fef2f2",
            color: "#991b1b",
            borderRadius: "8px",
            padding: "16px"
          }}

        >

          <strong>Unable to generate report</strong>

          <p>{error}</p>

        </div>

      )}


      {/* Generated report */}

      {report && (

        <div style={{ marginTop: "35px" }}>

          <hr />

          <h2>AI Business Report</h2>


          {/* PDF download button */}

          <button

            type="button"

            onClick={downloadReport}

            disabled={exporting}

            style={{
              background: "#164e63",
              color: "white",
              border: 0,
              padding: "12px 20px",
              fontWeight: "bold",
              borderRadius: "8px",
              cursor: exporting
                ? "wait"
                : "pointer"
            }}

          >

            {exporting

              ? "Preparing PDF..."

              : "Download PDF Report"}

          </button>


          {/* PDF errors */}

          {pdfError && (

            <p
              role="alert"
              style={{ color: "#dc2626" }}
            >
              {pdfError}
            </p>

          )}


          <p>
            Generated using Google Gemini and BusinessIQ
            financial analytics.
          </p>


          {/* Report summary cards */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(160px, 1fr))",
              gap: "14px",
              marginBottom: "25px"
            }}
          >

            <div style={cardStyle}>

              <h2 style={{ color: "#2563eb" }}>
                {report.key_findings.length}
              </h2>

              <p>Key Findings</p>

            </div>


            <div style={cardStyle}>

              <h2 style={{ color: "#dc2626" }}>
                {report.risks.length}
              </h2>

              <p>Identified Risks</p>

            </div>


            <div style={cardStyle}>

              <h2 style={{ color: "#16a34a" }}>
                {report.recommendations.length}
              </h2>

              <p>Recommended Actions</p>

            </div>


            <div style={cardStyle}>

              <h2 style={{ color: "#9333ea" }}>

                {
                  report.recommendations.filter(
                    (item) => item.priority === "High"
                  ).length
                }

              </h2>

              <p>High Priority Actions</p>

            </div>

          </div>


          {/* 1. Executive Summary */}

          <details open style={sectionStyle}>

            <summary style={summaryStyle}>
              1. Executive Summary
            </summary>

            <p>
              {report.executive_summary}
            </p>

          </details>


          {/* 2. Key Findings */}

          <details style={sectionStyle}>

            <summary style={summaryStyle}>
              2. Key Findings ({report.key_findings.length})
            </summary>

            {report.key_findings.length === 0 && (

              <p>
                Insufficient information to identify
                significant findings.
              </p>

            )}

            {report.key_findings.map((finding, index) => (

              <article

                key={index}

                style={{
                  ...cardStyle,
                  borderLeft: "5px solid #2563eb"
                }}

              >

                <h3>{finding.title}</h3>

                <p>{finding.explanation}</p>

                <Evidence text={finding.evidence} />

              </article>

            ))}

          </details>


          {/* 3. Risks and Concerns */}

          <details style={sectionStyle}>

            <summary style={summaryStyle}>
              3. Risks and Concerns ({report.risks.length})
            </summary>

            {sortedRisks.length === 0 && (

              <p>
                No specific risks were identified from
                the available data.
              </p>

            )}

            {sortedRisks.map((risk, index) => (

              <article

                key={index}

                style={{
                  ...cardStyle,
                  borderLeft: "5px solid #dc2626"
                }}

              >

                <h3>{risk.title}</h3>

                <p>
                  Severity:{" "}
                  <Badge value={risk.severity} />
                </p>

                <p>{risk.explanation}</p>

                <Evidence text={risk.evidence} />

              </article>

            ))}

          </details>


          {/* 4. Recommended Actions */}

          <details style={sectionStyle}>

            <summary style={summaryStyle}>
              4. Recommended Actions (
              {report.recommendations.length})
            </summary>


            {sortedRecommendations.length === 0 && (

              <p>
                Insufficient information to generate
                recommendations.
              </p>

            )}


            {sortedRecommendations.map(

              (recommendation, index) => (

                <article

                  key={index}

                  style={{
                    ...cardStyle,
                    borderLeft: "5px solid #16a34a"
                  }}

                >

                  <h3>
                    {index + 1}. {recommendation.title}
                  </h3>

                  <p>
                    Priority:{" "}
                    <Badge value={recommendation.priority} />
                  </p>

                  <h4>Recommended Action</h4>

                  <p>{recommendation.action}</p>

                  <h4>Why this matters</h4>

                  <p>{recommendation.justification}</p>

                  <Evidence text={recommendation.evidence} />


                  <div
                    style={{
                      padding: "12px",
                      backgroundColor: "#f0fdf4",
                      color: "#166534",
                      borderRadius: "6px",
                      marginTop: "12px"
                    }}
                  >

                    <strong>
                      How to measure success
                    </strong>

                    <p style={{ marginBottom: 0 }}>
                      {recommendation.kpi}
                    </p>

                  </div>

                </article>

              )

            )}

          </details>


          {/* 5. Personalized Question */}

          {submittedQuestion &&
            report.question_response && (

              <details

                open

                style={{
                  ...sectionStyle,
                  border: "2px solid #9333ea"
                }}

              >

                <summary style={summaryStyle}>
                  5. Your Question
                </summary>

                <div
                  style={{
                    padding: "16px",
                    marginTop: "15px",
                    borderRadius: "8px",
                    backgroundColor: "#faf5ff",
                    color: "#6b21a8"
                  }}
                >

                  <strong>
                    {submittedQuestion}
                  </strong>

                </div>

                <h3>AI Response</h3>

                <p>
                  {report.question_response.answer}
                </p>

                <Evidence
                  text={report.question_response.evidence}
                />

                <h4>Limitations</h4>

                <p>
                  {report.question_response.limitations}
                </p>

              </details>

            )}


          {/* Data limitations */}

          {report.limitations.length > 0 && (

            <div
              style={{
                padding: "18px",
                backgroundColor: "#fffbeb",
                color: "#92400e",
                borderRadius: "10px",
                marginTop: "20px"
              }}
            >

              <strong>Data Limitations</strong>

              <ul>

                {report.limitations.map(

                  (limitation, index) => (

                    <li key={index}>
                      {limitation}
                    </li>

                  )

                )}

              </ul>

            </div>

          )}


          {/* AI disclaimer */}

          <p
            style={{
              marginTop: "25px",
              fontSize: "14px"
            }}
          >

            AI-generated insights may contain errors.
            Verify important findings against your original
            business records before making decisions.

          </p>

        </div>

      )}

    </section>

  );

}