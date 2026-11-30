# Dhruva Space - Data Science / ML Intern (enquiry)

- **Score:** 100  |  **Location:** India  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://dhruvaspace.com
- **Contact:** careers@dhruvaspace.com
- **Send from:** pragadeeswarands45@gmail.com
- **Why you fit:** Strong background in geospatial data processing, computer vision, and machine learning with practical experience in geodesic bearing triangulation and PostGIS.
- **Resume PDF:** `out/resumes/2026-11-30_0e542cd7a29b8cf9.pdf` (in run artifacts)

## Email
**Subject:** Data Science / ML Intern application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering looking for a Data Science / ML Intern role at Dhruva Space.

I built GEO-CASCADIA (https://github.com/coderpragadeeswaran/geo-cascadia), achieving a 2.52 m median error vs OSM on 240 buildings using geodesic bearing triangulation and PostGIS. Previously, as a Data Analytics Intern at Techknowledgey, I worked on a RAG-based document-processing pipeline. At Zoho Corporation, I built a Transformer-based Named Entity Recognition (NER) model.

My resume is attached. Would you be open to a quick chat?

Thanks,
Pragadeeswaran
If you're not the right person for this, just let me know.
```

## Portal cover note
```
I am an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering with skills in computer vision, geospatial analytics, and deep learning. I built GEO-CASCADIA, an end-to-end system achieving a 2.52 m median error vs OSM on 240 buildings using geodesic bearing triangulation and PostGIS. Additionally, I worked on a RAG-based document-processing pipeline at Techknowledgey and built a Transformer-based Named Entity Recognition model at Zoho Corporation.
```

## Interview prep
**Q: How did you calculate location accuracy in your GEO-CASCADIA project?**

I implemented geodesic bearing triangulation across street-level panoramas and matched the calculated coordinates against OpenStreetMap building footprints using PostGIS. On 240 evaluated buildings, this achieved a 2.52 m median error, with 67.5% of predictions within 3.5 m compared to a 7.25 m baseline.

**Q: How did you design the multi-tier vision architecture in GEO-CASCADIA?**

I built a 3-tier cascade using YOLOv8s for object detection, PaddleOCR for text extraction, and Amazon Nova Lite VLM for verification. Training data was pre-labelled using Gemini API, and I resolved train/val duplicate data leakage to reach a 0.625 weighted F1 score on 150 held-out photos.

**Q: How did you handle the deployment of your geospatial vision platform?**

I deployed the system on AWS GPU EC2 using FastAPI and React. I integrated role-based workflows for Commissioner, Zonal, and Field roles along with ward-level task routing.

**Q: What was your focus during your internship at Techknowledgey?**

I worked on a RAG-based document-processing pipeline that extracted text and images from books and compared the output against original sources to flag mismatches and keep retrieval data clean.

**Q: What did you build during your internship at Zoho Corporation?**

After studying Transformer architectures, I built a Transformer-based Named Entity Recognition (NER) model covering data preprocessing, training, and evaluation.


## Guard warnings (review before sending)
- cover: sentence about Zoho uses 'rag', which is not in that job's bullet
- cover: sentence about Zoho uses 'rag-based', which is not in that job's bullet