# Vinfotech - Computer Vision Intern

- **Score:** 100  |  **Location:** Madhya Pradesh  |  **Pay:** Up to ₹15,000.00 per month  |  **Rounds:** not listed
- **Apply link:** https://in.indeed.com/viewjob?jk=9b1b5c5389ae8525
- **Contact:** jobs@vinfotech.com
- **Send from:** pragadeeswaranss@student.tce.edu
- **Why you fit:** End-to-end computer vision experience combining object detection (YOLOv8), OCR (PaddleOCR), dataset validation, and AWS deployment.
- **Resume PDF:** `out/resumes/2026-11-30_83b77e9a048b2b2a.pdf` (in run artifacts)

## Email
**Subject:** Computer Vision Intern application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am an M.Sc. Data Science student at TCE interested in the Computer Vision Intern role. For GEO-CASCADIA (https://github.com/coderpragadeeswaran/geo-cascadia), I built an end-to-end vision pipeline with YOLOv8s and PaddleOCR to detect, classify, and inventory street objects, reaching a 0.625 weighted F1 on 150 held-out images and deploying on AWS GPU EC2. At Techknowledgey, I built OCR document-processing pipelines to extract text and images from books.

My resume is attached. Are you available for a brief call to discuss your current projects?

Thanks,
Pragadeeswaran
If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
I am an M.Sc. Data Science student at Thiagarajar College of Engineering with experience building computer vision and OCR pipelines. In my GEO-CASCADIA project, I designed a 3-tier vision cascade using YOLOv8s and PaddleOCR to detect and classify street assets, achieving a 0.625 weighted F1 score on 150 held-out images and deploying on AWS GPU EC2. At Techknowledgey, I built document-processing workflows extracting text and images. I can independently plan, train, and deploy vision pipelines for your team.
```

## Interview prep
**Q: How do you combine object detection and OCR in a practical computer vision pipeline?**

In GEO-CASCADIA, I designed a 3-tier vision cascade where YOLOv8s first detects object regions, PaddleOCR extracts visible text from bounding boxes, and Amazon Nova Lite VLM processes complex visual attributes, achieving a 0.625 weighted F1 score.

**Q: How do you prevent data leakage and validate model performance?**

During GEO-CASCADIA development, I identified train/val duplicate leakage that was artificially inflating early evaluation scores. I rebuilt the training dataset with Gemini pre-labelling and evaluated the final detector strictly on 150 held-out photos.

**Q: What is your experience with OCR document processing?**

At Techknowledgey, I worked on a RAG document-processing pipeline that extracted text and images from books and cross-checked output against original source files to flag mismatches and preserve clean data.

**Q: How do you deploy computer vision models to production environments?**

I deployed the GEO-CASCADIA pipeline on an AWS GPU EC2 instance with a FastAPI backend and React frontend, serving role-based workflows for administrative and field tasks.

**Q: Have you used computer vision for physical measurement or distance estimation?**

In GEO-CASCADIA, I implemented geodesic bearing triangulation across camera panoramas matched to PostGIS and OpenStreetMap footprints, achieving a 2.52 m median location error across 240 buildings.

## Gaps (don't claim these; learn or prepare an honest answer)
CCTV multi-person tracking / re-identification, PPE detection models, Assembly verification workflows