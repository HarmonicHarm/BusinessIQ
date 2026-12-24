# BusinessIQ

### AI-Powered Business Analytics Platform

BusinessIQ is a cloud-deployed, full-stack analytics application that transforms raw sales data into business performance dashboards, revenue forecasts, AI-generated insights and downloadable PDF reports.

Users can explore example businesses or upload their own CSV datasets without requiring SQL, programming or business intelligence software.

**[Live Application](https://businessanalytics.amplify.app)** · **[CI/CD Workflows](https://github.com/HarmonicHarm/test_website/actions)**

![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)
![Kubernetes](https://img.shields.io/badge/Kubernetes-326CE5?logo=kubernetes&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-232F3E?logo=amazonwebservices&logoColor=white)
![LangChain](https://img.shields.io/badge/LangChain-1C3C3C?logo=langchain&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-8E75B2?logo=googlegemini&logoColor=white)

---

## Application Preview

### Interactive Revenue Forecasting

Explore historical revenue and compare projected business performance across different growth scenarios.

![Revenue Forecasting](docs/screenshots/forecast.png)

### AI Business Insights

Generate structured business reports using calculated financial metrics, historical performance and custom business questions.

![AI Insights](docs/screenshots/insights.png)

### Business Performance, Recommendations and Reporting

<p align="center">
  <img src="docs/screenshots/overview.png" width="26%" alt="Business Overview">
  <img src="docs/screenshots/rec_actions.png" width="34%" alt="AI Recommended Actions">
  <img src="docs/screenshots/pdf.png" width="34%" alt="Generated PDF Report">
</p>

---

## Try the Application

1. Open the [live application](https://businessanalytics.amplify.app).
2. Select the Electronics Store example dataset.
3. Explore business performance and revenue forecasting.
4. Open AI Insights and enter a business question.
5. Generate and download a PDF report.

Example question

> Which products should I prioritize to increase gross profit, and why?

The application includes synthetic example datasets that allow visitors to explore the platform without providing their own business data.

---

## Core Features

### CSV Ingestion and AI Column Mapping

Business datasets frequently use inconsistent column names and formats.

BusinessIQ uses Gemini through LangChain to identify potential column mappings and convert uploaded data into a standardized format.

- CSV file validation
- AI-assisted column identification
- User confirmation and manual corrections
- Data type conversion and standardization
- Missing data and invalid value handling

### Business Performance Analytics

Calculates financial and operational metrics using Python, Pandas and SQL.

- Total revenue
- Cost of goods sold
- Gross profit and gross margin
- Average order value
- Completed orders
- Units sold
- Product performance
- Monthly revenue trends

### Interactive Revenue Forecasting

Provides scenario-based revenue projections using historical business performance and adjustable growth assumptions.

- Historical revenue visualization
- Multiple growth scenarios
- Adjustable forecast assumptions
- Interactive charts
- Limited historical data warnings

### AI-Generated Business Insights

Integrates LangChain and Google Gemini to generate structured business reports containing:

- Executive summaries
- Key business findings
- Risks and operational pressures
- Recommended actions
- Responses to custom business questions

### PDF Report Generation

Generates downloadable business reports directly within the browser.

Reports include financial metrics, revenue charts, product performance and AI-generated business recommendations.

Existing analysis results are reused during PDF generation, avoiding additional AI requests.

---

## Example Business Analysis

The Electronics Store example contains 4,000 synthetic orders covering January 2024 through December 2025.

| Performance Metric | Result |
|---|---:|
| Revenue | $295,593.35 |
| Cost of Goods Sold | $141,814.00 |
| Gross Profit | $153,779.35 |
| Gross Margin | 52.02% |
| Completed Orders | 3,701 |
| Units Sold | 8,734 |
| Average Order Value | $79.87 |

These calculations provide the numerical foundation for the forecasting and AI reporting features.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React, JavaScript |
| Data Visualization | Recharts |
| Backend | Python, FastAPI, Uvicorn |
| Data Processing | Pandas |
| Database | PostgreSQL, SQL |
| Artificial Intelligence | Google Gemini, LangChain |
| Data Validation | Pydantic |
| PDF Generation | pdf-lib |
| Containerization | Docker |
| Container Orchestration | Kubernetes, K3s |
| Cloud Infrastructure | AWS Lightsail, Amplify, ECR |
| Networking | Traefik, HTTPS, CORS |
| CI/CD | GitHub Actions, AWS Amplify, systemd |
| Cloud Authentication | AWS IAM, OpenID Connect |
| Testing | pytest |
| Dependency Management | uv |

---

## System Architecture

BusinessIQ uses a distributed frontend and backend architecture hosted on AWS.

The frontend is independently deployed through AWS Amplify. The backend and PostgreSQL database run as containerized workloads within a Kubernetes cluster hosted on AWS Lightsail.

| Layer | Component | Responsibility |
|---|---|---|
| 1. Client | Web Browser | Dataset selection, file uploads and user interaction |
| 2. Frontend | AWS Amplify | Hosts and deploys the Next.js application |
| 3. Networking | Traefik | HTTPS termination, request routing and rate limiting |
| 4. Orchestration | K3s on AWS Lightsail | Manages container workloads and application deployments |
| 5. Application | FastAPI | Processes requests and coordinates analytics |
| 6. Data | PostgreSQL and Pandas | Stores relational example data and calculates business metrics |
| 7. AI | LangChain and Gemini | Generates structured business insights |
| 8. Reporting | React, Recharts and pdf-lib | Displays results and generates downloadable reports |

### How a Request Travels Through the System

When a user generates an AI report from an uploaded dataset:

1. The Next.js frontend collects the CSV file and column mappings.
2. The browser submits an HTTPS request to the backend.
3. Traefik applies routing rules, request size restrictions and rate limits.
4. A Kubernetes Service forwards the request to the FastAPI container.
5. FastAPI validates the request and standardizes the uploaded data.
6. Pandas calculates financial and operational statistics.
7. LangChain prepares the calculated statistics and business question for Gemini.
8. Gemini generates a structured business report.
9. Pydantic validates the response structure.
10. The frontend displays the report and enables PDF generation.

This architecture separates presentation, networking, data processing, AI generation and infrastructure management.

---

## AI Engineering

A central engineering decision was separating financial calculations from language model interpretation.

### Numerical Analysis

Python, SQL and Pandas calculate business metrics before the language model is called.

These include revenue, profit margins, product concentration, historical trends and other business statistics.

### AI Interpretation

LangChain coordinates communication with Gemini using the calculated business statistics and an optional user question.

The model interprets these results and generates findings, risks and recommended actions.

### Structured Output Validation

Pydantic models define the expected AI response structure.

Each generated report must follow a predefined schema before it can be displayed by the frontend.

This approach improves response consistency, reduces reliance on language models for arithmetic and simplifies frontend integration.

AI-generated interpretations may still contain errors and should be reviewed before making business decisions.

### Related Source Code

- [Business Statistics Engine](backend/insight_metrics.py)
- [AI Insights and Response Models](backend/insights.py)
- [AI Insights Dashboard](app/Insights.js)
- [PDF Report Generator](app/insightsPdf.js)

---

## Cloud Infrastructure

### AWS Amplify

Hosts the Next.js frontend and automatically builds and deploys frontend updates from GitHub.

### AWS Lightsail

Provides the Linux server hosting the Kubernetes environment, backend application and database.

### Docker

Packages the FastAPI application and its dependencies into a reproducible container image.

### Amazon Elastic Container Registry

Stores backend Docker images and maintains versioned application releases.

Each backend release is tagged with its Git commit SHA, allowing deployed images to be associated with specific source code revisions.

### Kubernetes and K3s

K3s provides a lightweight Kubernetes distribution suitable for the application's infrastructure requirements.

Kubernetes manages:

- Application deployments
- Container lifecycle
- Internal service networking
- Health and readiness checks
- Rolling application updates
- Container restart policies
- PostgreSQL workloads

### Traefik

Acts as the reverse proxy and ingress controller for the backend.

Traefik manages:

- HTTPS connections
- API request routing
- Cross-origin request policies
- Request size restrictions
- Endpoint-specific rate limiting

---

## Automated CI/CD Pipeline

BusinessIQ implements separate automated deployment pipelines for the frontend and backend.

### Frontend Deployment

AWS Amplify monitors the GitHub repository for updates and automatically builds and publishes the Next.js application.

### Backend Deployment

The backend delivery pipeline integrates GitHub Actions, PostgreSQL, AWS IAM, Docker, Amazon ECR, Linux systemd and Kubernetes.

| Stage | Technology | Operation |
|---|---|---|
| 1 | GitHub | Developer pushes backend changes to master |
| 2 | GitHub Actions | Starts the automated workflow |
| 3 | PostgreSQL | Creates a temporary test database |
| 4 | SQL | Initializes the schema and imports test datasets |
| 5 | uv | Installs locked Python dependencies |
| 6 | pytest | Executes the automated backend test suite |
| 7 | AWS IAM and OIDC | Provides temporary AWS deployment credentials |
| 8 | Docker | Builds the backend container image |
| 9 | Amazon ECR | Stores the versioned image and updates the release tag |
| 10 | systemd | Checks for newly published releases on Lightsail |
| 11 | Kubernetes | Performs a rolling deployment of the new image |
| 12 | Health Checks | Verifies application availability |
| 13 | Deployment Script | Confirms the release or restores the previous image |

### Continuous Integration

Every relevant backend change triggers an isolated GitHub Actions environment.

The workflow provisions PostgreSQL, initializes the database schema, imports example data and executes the automated test suite.

A failed test prevents the Docker image from being published.

### Secure AWS Authentication

GitHub Actions uses OpenID Connect to assume an AWS IAM deployment role.

This provides temporary AWS credentials during deployment without requiring long-lived AWS access keys to be stored in the repository.

### Container Publishing

Successful builds produce two Docker image references in Amazon ECR.

| Image Tag | Purpose |
|---|---|
| Git Commit SHA | Identifies a specific application version |
| `lightsail` | Identifies the latest published release intended for deployment |

### Automated Release Detection

A systemd timer on AWS Lightsail periodically checks Amazon ECR for new releases.

The deployment service compares the current Kubernetes image digest against the latest published image digest.

If a new release is detected, the service updates the Kubernetes deployment using the specific image digest.

### Rolling Deployments and Automatic Rollback

During an update, Kubernetes starts the replacement application pod and evaluates its readiness.

The deployment service monitors rollout progress and checks application availability.

If the deployment fails:

- The previous working image is restored.
- The failed image digest is recorded.
- Repeated deployment attempts of the same failed release are prevented.
- A subsequent corrected release can be deployed automatically.

This allows backend application updates to be delivered without manually connecting to the server for each release.

Infrastructure configuration changes are managed separately through Kubernetes manifests.

[View Backend Deployment Workflow](.github/workflows/deploy-backend.yml)

[View Kubernetes Configuration](infra/k3s/)

---

## Engineering Challenges and Solutions

### 1. Reducing Cloud Infrastructure Costs

The application originally used managed Kubernetes infrastructure through Amazon EKS.

For a portfolio-scale workload, the infrastructure introduced additional operating costs and resource requirements.

The backend was migrated to a lightweight K3s Kubernetes cluster running on AWS Lightsail.

This retained container orchestration, rolling deployments, ingress routing and service management while reducing infrastructure overhead.

The trade-off is that the current single-server deployment has a single point of failure and offers less redundancy than a multi-node production environment.

### 2. Recovering From Failed Deployments

During the introduction of AI Insights, newly created Python modules were omitted from the backend Docker image.

The source-level automated tests passed, but the deployed container could not start successfully.

The deployment automation restored the previous working application image and prevented repeated attempts to deploy the failed release.

The Dockerfile was corrected, and the subsequent release was deployed successfully.

This demonstrated the importance of validating application packaging and deployment health in addition to source-level testing.

### 3. Handling Inconsistent Business Data

Uploaded datasets may use different column names, date formats and financial representations.

An AI-assisted mapping system identifies potential column relationships, while user confirmation and Python validation provide additional control over the resulting dataset.

### 4. Improving AI Report Reliability

Financial calculations are performed programmatically before AI generation.

The language model receives calculated business statistics, and its response is validated against structured Pydantic models.

This reduces arithmetic errors and creates a predictable response format for the frontend.

### 5. Managing AI Usage

AI generation endpoints have separate rate limits from standard analytical endpoints.

This allows users to explore conventional analytics more frequently while controlling access to resource-intensive AI operations.

---

## Security and Resource Controls

The application implements multiple layers of request validation and infrastructure protection.

| Control | Implementation |
|---|---|
| Encrypted Communication | HTTPS through Traefik |
| Cross-Origin Access | CORS middleware |
| Upload Restrictions | CSV validation and file size limits |
| AI Usage Controls | Dedicated request rate limiting |
| Analytics Usage Controls | Endpoint-specific rate limiting |
| Request Validation | FastAPI and Pydantic |
| AI Response Validation | Structured Pydantic models |
| Cloud Authentication | AWS IAM and OIDC |
| Deployment Protection | Automated testing and rollback |
| AI Data Processing | User consent for uploaded dataset analysis |

The public demonstration application is intended for example and non-sensitive datasets.

Users should avoid uploading confidential, personal or commercially sensitive information.

---

## Automated Testing

The backend includes 147 automated tests covering application logic, data processing and API behavior.

| Test Area | Coverage |
|---|---|
| Business Analytics | Revenue, profit, margins and order calculations |
| CSV Ingestion | Invalid files, missing values and data validation |
| Data Standardization | Column mappings and format conversion |
| Database Integration | PostgreSQL queries and business metrics |
| Forecasting | Historical data and projection calculations |
| AI Insights | Statistical calculations and structured responses |
| API Integration | Endpoint behavior and error handling |
| AI Service Failures | Missing credentials, unavailable services and rate limits |

AI service interactions are mocked during automated testing to provide repeatable results without requiring live model requests.

The backend test suite is integrated into the GitHub Actions deployment workflow.

[View Automated Tests](backend/tests/)

---

## Repository Structure

```text
BusinessIQ/
├── app/
│   ├── page.js
│   ├── Insights.js
│   └── insightsPdf.js
│
├── backend/
│   ├── api.py
│   ├── db.py
│   ├── analysis.py
│   ├── ingestion.py
│   ├── standardization.py
│   ├── uploaded_analysis.py
│   ├── forecasting.py
│   ├── examples.py
│   ├── insights.py
│   ├── insight_metrics.py
│   ├── Dockerfile
│   ├── pyproject.toml
│   ├── uv.lock
│   ├── data/
│   ├── sql/
│   └── tests/
│
├── infra/
│   └── k3s/
│
├── docs/
│   └── screenshots/
│
├── .github/
│   └── workflows/
│       └── deploy-backend.yml
│
└── README.md
```

---

## Future Improvements

- Container-level integration testing before image publication
- Multi-node Kubernetes deployment
- Infrastructure as Code
- Centralized application monitoring
- User authentication and saved analysis history
- Advanced statistical forecasting models
- Power BI integration

---

## Project Status

**MVP deployed and operational.**

BusinessIQ demonstrates the end-to-end development of a cloud-hosted analytics application, covering frontend development, backend engineering, relational databases, data analytics, AI integration, containerization, Kubernetes orchestration and automated cloud deployment.

**[Explore BusinessIQ](https://businessanalytics.amplify.app)**