# Dhruva Space - Data Science / ML Intern (enquiry)

- **Score:** 100  |  **Location:** India  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://dhruvaspace.com
- **Contact:** careers@dhruvaspace.com
- **Send from:** pragadeeswarands45@gmail.com
- **Why you fit:** Integrated M.Sc. Data Science student combining spatial analytics and computer vision, demonstrated by building an end-to-end GeoAI system achieving 2.52 m median location error.
- **Resume PDF:** `out/resumes/2026-11-30_0e542cd7a29b8cf9.pdf` (in run artifacts)

## Email
**Subject:** Data Science / ML Intern Application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am reaching out regarding a Data Science / ML Intern position at Dhruva Space. As an Integrated M.Sc. Data Science student at TCE, I specialize in computer vision and geospatial analytics. In my project GEO-CASCADIA (https://github.com/coderpragadeeswaran/geo-cascadia), I built an end-to-end system achieving a 2.52 m median location error across 240 buildings using geodesic triangulation and PostGIS. I also completed internships at Zoho Corporation building Transformer NER models and Techknowledgey working on RAG pipelines. My resume is attached. Are you available for a short call next week?

Thanks,
Pragadeeswaran
If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
I am an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering focusing on computer vision and geospatial machine learning. In my GEO-CASCADIA project, I built an end-to-end GeoAI system achieving a 2.52 m median error on 240 buildings using geodesic bearing triangulation and PostGIS. Additionally, I built Transformer-based NER models at Zoho Corporation and worked on RAG document processing pipelines at Techknowledgey. I bring practical spatial data and ML experience to Dhruva Space.
```

## Interview prep
**Q: How did you achieve a 2.52 m median error in object geolocation?**

I implemented geodesic bearing triangulation across multiple panoramic views and matched target rays to OpenStreetMap footprints in PostGIS. I also identified and resolved a cross-view matching bug, reducing median error from 7.25 m to 2.52 m on 240 evaluated buildings.

**Q: How did you design the vision cascade for asset detection?**

I constructed a 3-tier cascade: YOLOv8s for initial bounding box detection, PaddleOCR for textual asset parsing, and Amazon Nova Lite VLM for refined verification. I pre-labelled data using Gemini and resolved train/validation duplicate leakage, yielding a 0.625 weighted F1 score.

**Q: What experience do you have with geospatial software and APIs?**

I work extensively with PostGIS, OpenStreetMap footprints, Google Street View API, and geodesic calculations in Python. In GEO-CASCADIA, I combined these tools into an integrated pipeline for geographic entity mapping.

**Q: How did you handle model deployment and platform infrastructure?**

I deployed the system on AWS GPU EC2 instances using FastAPI and React. I built multi-tier workflows for Zonal and Field Commissioners with ward-level task routing to handle real-world operations.

**Q: What work have you done with NLP and text processing?**

At Zoho, I built a Transformer-based Named Entity Recognition model covering preprocessing, training, and evaluation. At Techknowledgey, I worked on a RAG document-processing pipeline comparing extracted text and image content against original sources.

## Gaps (don't claim these; learn or prepare an honest answer)
Satellite imagery domain specifics, C++ embedded ML