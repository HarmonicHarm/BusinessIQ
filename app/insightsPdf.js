import {
  PDFDocument,
  StandardFonts,
  rgb
} from "pdf-lib";


// ==========================================
// CREATE PDF DOCUMENT
// ==========================================

export async function createInsightsPdf(
  report,
  question,
  dataset
) {

  const doc = await PDFDocument.create();

  doc.setTitle("BusinessIQ | " + dataset);
  doc.setAuthor("BusinessIQ");

  const regular = await doc.embedFont(
    StandardFonts.Helvetica
  );

  const bold = await doc.embedFont(
    StandardFonts.HelveticaBold
  );


  // ==========================================
  // REPORT COLOURS
  // ==========================================

  const ink = rgb(0.07, 0.17, 0.26);

  const teal = rgb(0.01, 0.40, 0.41);

  const muted = rgb(0.28, 0.37, 0.45);

  const pale = rgb(0.92, 0.96, 0.97);


  // ==========================================
  // FORMATTING
  // ==========================================

  const cash = (value) =>
    value.toLocaleString("en-US", {
      style: "currency",
      currency: "USD"
    });

  const number = (value) =>
    value.toLocaleString("en-US");

  const date = new Date()
    .toISOString()
    .slice(0, 10);

  const clean = (value) =>
    String(value ?? "")
      .replace(/\s+/gu, " ")
      .trim();


  // ==========================================
  // PAGE CONFIGURATION
  // ==========================================

  const pageWidth = 612;
  const pageHeight = 792;

  const margin = 44;

  const contentWidth =
    pageWidth - margin * 2;

  let page;
  let y;

  const ctx = document
    .createElement("canvas")
    .getContext("2d");


  // ==========================================
  // TEXT MEASUREMENT
  // ==========================================

  function measure(text, size, font) {

    try {

      return font.widthOfTextAtSize(
        text,
        size
      );

    } catch {

      ctx.font =
        (font === bold ? "bold " : "") +
        size +
        "px Arial, sans-serif";

      return ctx.measureText(text).width;

    }

  }


  // ==========================================
  // DRAW TEXT
  // ==========================================

  async function label(
    value,
    x,
    top,
    size = 11,
    font = regular,
    color = ink,
    width = contentWidth
  ) {

    const text = clean(value);

    if (!text) return;

    const textWidth = measure(
      text,
      size,
      font
    );

    const scale = Math.min(
      1,
      width / Math.max(textWidth, 1)
    );

    try {

      font.encodeText(text);

      page.drawText(text, {

        x,

        y: pageHeight - top - size * scale,

        size: size * scale,

        font,

        color

      });

    } catch {

      // Fallback for characters that
      // Helvetica cannot display.

      const canvas =
        document.createElement("canvas");

      const factor = Math.min(
        3,
        8000 / (textWidth + 8)
      );

      canvas.width = Math.ceil(
        (textWidth + 8) * factor
      );

      canvas.height = Math.ceil(
        size * 2 * factor
      );

      const context =
        canvas.getContext("2d");

      context.scale(factor, factor);

      context.font =
        (font === bold ? "bold " : "") +
        size +
        "px Arial, sans-serif";

      context.fillStyle =
        "rgb(" +
        [
          color.red,
          color.green,
          color.blue
        ]
          .map((v) => Math.round(v * 255))
          .join(",") +
        ")";

      context.fillText(
        text,
        2,
        size * 1.35
      );

      const image = await doc.embedPng(
        canvas.toDataURL()
      );

      page.drawImage(image, {

        x: x - 2 * scale,

        y:
          pageHeight -
          top -
          size * 1.65 * scale,

        width: (textWidth + 8) * scale,

        height: size * 2 * scale

      });

    }

  }


  // ==========================================
  // DRAW RECTANGLES
  // ==========================================

  function box(
    x,
    top,
    width,
    height,
    color
  ) {

    page.drawRectangle({

      x,

      y: pageHeight - top - height,

      width,

      height,

      color

    });

  }


  // ==========================================
  // CREATE NEW PAGE
  // ==========================================

  async function newPage() {

    page = doc.addPage([
      pageWidth,
      pageHeight
    ]);

    // Header
    await label(
      "BusinessIQ",
      44,
      28,
      15,
      bold,
      teal
    );

    await label(
      dataset,
      185,
      31,
      10,
      regular,
      muted,
      230
    );

    await label(
      "Exported " + date,
      466,
      31,
      9,
      regular,
      muted
    );

    box(
      44,
      55,
      contentWidth,
      1,
      teal
    );

    // Footer
    box(
      44,
      748,
      contentWidth,
      1,
      pale
    );

    await label(
      "AI-generated interpretation / Verify findings against the source data",
      44,
      758,
      9,
      regular,
      muted
    );

    await label(
      String(doc.getPageCount()),
      548,
      758,
      9,
      bold,
      teal
    );

    y = 73;

  }


  // ==========================================
  // AUTOMATIC PAGE BREAKS
  // ==========================================

  async function room(height) {

    if (y + height > 736) {

      await newPage();

    }

  }


  // ==========================================
  // TEXT WRAPPING
  // ==========================================

  function wrap(value, size, font) {

    const lines = [];

    let line = "";

    for (const word of clean(value).split(" ")) {

      const next = line
        ? line + " " + word
        : word;

      if (
        measure(next, size, font)
        <= contentWidth - 6
      ) {

        line = next;

        continue;

      }

      if (line) {

        lines.push(line);

      }

      line = "";

      // Handle extremely long words
      for (const character of word) {

        if (
          measure(
            line + character,
            size,
            font
          ) > contentWidth - 6
        ) {

          lines.push(line);

          line = "";

        }

        line += character;

      }

    }

    if (line) {

      lines.push(line);

    }

    return lines;

  }


  // ==========================================
  // DRAW PARAGRAPHS
  // ==========================================

  async function paragraph(
    value,
    size = 11,
    font = regular,
    color = ink
  ) {

    const lines = wrap(
      value,
      size,
      font
    );

    const step = size + 5;

    if (lines.length < 8) {

      await room(
        lines.length * step
      );

    }

    for (const line of lines) {

      await room(step);

      await label(
        line,
        margin,
        y,
        size,
        font,
        color
      );

      y += step;

    }

    y += 6;

  }


  // ==========================================
  // SECTION HEADINGS
  // ==========================================

  async function section(
    title,
    reserve = 95
  ) {

    await room(reserve);

    y += 6;

    box(
      margin,
      y,
      3,
      17,
      teal
    );

    await label(
      title,
      55,
      y - 1,
      15,
      bold
    );

    y += 28;

  }


  // ==========================================
  // BEGIN REPORT
  // ==========================================

  await newPage();

  await label(
    "Business Performance",
    margin,
    y,
    25,
    bold
  );

  y += 42;

  const data = report.report_data;


  // ==========================================
  // KEY PERFORMANCE INDICATORS
  // ==========================================

  if (data?.overview) {

    const k = data.overview;

    const stats = [

      ["Revenue", k.revenue, cash],

      ["Gross profit", k.gross_profit, cash],

      [
        "Gross margin",
        k.gross_margin,
        (n) => n.toFixed(2) + "%"
      ],

      ["Orders", k.completed_orders, number],

      ["Units sold", k.units_sold, number],

      [
        "Avg. order",
        k.average_order_value,
        cash
      ]

    ]
      .filter(([, value]) =>
        Number.isFinite(value)
      )
      .slice(0, 5);


    for (let i = 0; i < stats.length; i++) {

      const [
        name,
        value,
        format
      ] = stats[i];

      const x = 44 + 106 * i;

      box(
        x,
        y,
        100,
        54,
        pale
      );

      await label(
        name,
        x + 7,
        y + 8,
        9,
        bold,
        teal
      );

      await label(
        format(value),
        x + 7,
        y + 25,
        14,
        bold,
        ink,
        86
      );

    }

    y += 65;


    // ==========================================
    // MONTHLY REVENUE CHART
    // ==========================================

    const months = data.months || [];

    if (months.length > 1) {

      await section(
        "Monthly Revenue",
        150
      );

      const peak = Math.max(
        1,
        ...months.map((month) =>
          month.revenue
        )
      );

      const step = 440 / months.length;


      // Horizontal grid lines
      for (const fraction of [0, 0.5, 1]) {

        box(
          122,
          y + 80 * (1 - fraction),
          446,
          0.6,
          pale
        );

        await label(
          cash(peak * fraction),
          44,
          y + 80 * (1 - fraction) - 5,
          9,
          regular,
          muted,
          72
        );

      }


      // Revenue bars
      for (const [i, month] of months.entries()) {

        const height =
          80 * month.revenue / peak;

        if (height > 0) {

          box(
            125 + i * step,
            y + 80 - height,
            step * 0.78,
            height,
            teal
          );

        }

        // Limit the number of date labels
        if (
          i % Math.ceil(months.length / 6) === 0
        ) {

          await label(
            month.month,
            123 + i * step,
            y + 87,
            8,
            regular,
            muted
          );

        }

      }

      y += 103;

      await label(
        "Observed months only / " +
        months[0].month +
        " to " +
        months[months.length - 1].month +
        " / Up to 24 months",
        44,
        y,
        9,
        regular,
        muted
      );

      y += 21;

    }


    // ==========================================
    // TOP PRODUCTS CHART
    // ==========================================

    const products =
      (data.products || []).slice(0, 5);

    if (products.length > 0) {

      await section(
        "Top Products by Revenue",
        40 + products.length * 20
      );

      const peak = Math.max(
        1,
        ...products.map((product) =>
          product.revenue
        )
      );

      for (const product of products) {

        await label(
          product.product ?? "Unnamed",
          44,
          y,
          10,
          regular,
          ink,
          155
        );

        // Background bar
        box(
          210,
          y + 2,
          257,
          9,
          pale
        );

        // Revenue bar
        if (product.revenue > 0) {

          box(
            210,
            y + 2,
            257 * product.revenue / peak,
            9,
            teal
          );

        }

        await label(
          cash(product.revenue),
          478,
          y,
          10,
          bold,
          ink,
          90
        );

        y += 20;

      }

    }

  }


  // ==========================================
  // EXECUTIVE SUMMARY
  // ==========================================

  await section("Executive Summary");

  await paragraph(
    report.executive_summary
  );


  // ==========================================
  // PERSONALIZED QUESTION
  // ==========================================

  const answer = report.question_response;

  if (answer) {

    await section("Your Question");

    await paragraph(
      question,
      11,
      bold
    );

    await paragraph(answer.answer);

    if (answer.evidence) {

      await paragraph(
        "Evidence: " + answer.evidence,
        10,
        regular,
        teal
      );

    }

    if (answer.limitations) {

      await paragraph(
        "Limitations: " + answer.limitations,
        10,
        regular,
        muted
      );

    }

  }


  // ==========================================
  // FINDINGS, RISKS AND RECOMMENDATIONS
  // ==========================================

  const sections = [

    [
      "Key Findings",
      report.key_findings
    ],

    [
      "Risks and Concerns",
      report.risks
    ],

    [
      "Recommended Actions",
      report.recommendations
    ]

  ];

  for (const [title, items] of sections) {

    if (!items.length) continue;

    await section(title, 140);

    for (const item of items) {

      await room(90);

      const flag = item.priority
        ? item.priority + " priority"
        : item.severity
          ? item.severity + " risk"
          : "";

      await paragraph(
        (flag ? flag + " / " : "") +
        item.title,
        12,
        bold
      );

      if (item.action) {

        await paragraph(item.action);

      }

      await paragraph(
        item.explanation ||
        item.justification
      );

      if (item.evidence) {

        await paragraph(
          "Evidence: " + item.evidence,
          10,
          regular,
          teal
        );

      }

      if (item.kpi) {

        await paragraph(
          "Track: " + item.kpi,
          10,
          bold,
          muted
        );

      }

      y += 7;

    }

  }


  // ==========================================
  // DATA LIMITATIONS
  // ==========================================

  if (report.limitations.length > 0) {

    await section("Data Limitations");

    for (const note of report.limitations) {

      await paragraph(
        "• " + note,
        10,
        regular,
        muted
      );

    }

  }


  // ==========================================
  // RETURN PDF
  // ==========================================

  return doc.save();

}


// ==========================================
// DOWNLOAD PDF
// ==========================================

export async function downloadInsightsPdf(
  report,
  question,
  dataset
) {

  const bytes = await createInsightsPdf(
    report,
    question,
    dataset
  );

  const blob = new Blob(
    [bytes],
    {
      type: "application/pdf"
    }
  );

  const url = URL.createObjectURL(blob);

  const link =
    document.createElement("a");

  link.href = url;

  link.download =
    "BusinessIQ-Insights-" +
    new Date().toISOString().slice(0, 10) +
    ".pdf";

  document.body.appendChild(link);

  link.click();

  link.remove();

  // Release browser memory
  setTimeout(() => {

    URL.revokeObjectURL(url);

  }, 60000);

}