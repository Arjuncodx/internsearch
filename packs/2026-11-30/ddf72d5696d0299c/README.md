# CynLr - Data Science / ML Intern (enquiry)

- **Score:** 100  |  **Location:** India  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://cynlr.com
- **Contact:** talent@cynlr.com
- **Send from:** pragadeeswaranss@student.tce.edu
- **Why you fit:** Demonstrated expertise in building multi-tier computer vision pipelines (YOLOv8, PaddleOCR, VLMs) and deploying end-to-end ML systems.
- **Resume PDF:** `out/resumes/2026-11-30_ddf72d5696d0299c.pdf` (in run artifacts)

## Email
**Subject:** Data Science / ML Intern enquiry - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am reaching out to enquire about Data Science / ML Intern opportunities at CynLr. I am a Data Science student at TCE with experience in computer vision and machine learning. In my project GEO-CASCADIA (https://github.com/coderpragadeeswaran/geo-cascadia), I built and deployed an end-to-end system with a 3-tier vision cascade (YOLOv8s, PaddleOCR, Amazon Nova Lite VLM) that achieved a 2.52 m median error on 240 buildings. Previously, I trained Transformer-based NER models during my ML internship at Zoho.

My resume is attached. Are you open to a brief call to discuss potential internship roles?

Thanks,
Pragadeeswaran

If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
As an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering, I focus on computer vision and machine learning deployment. In my GEO-CASCADIA project, I built an end-to-end vision cascade combining YOLOv8s, PaddleOCR, and Amazon Nova Lite VLM, achieving a 2.52 m median localization error on 240 buildings. During my ML internship at Zoho, I built Transformer-based NER models from data preprocessing to evaluation. I am eager to apply my vision and deep learning skills to ML projects at CynLr.
```

## Interview prep
**Q: How did you design your vision pipeline in GEO-CASCADIA?**

I designed a 3-tier vision cascade starting with YOLOv8s for initial object detection, followed by PaddleOCR for text extraction, and Amazon Nova Lite VLM for detailed vision-language understanding. I pre-labelled data with Gemini and caught train/val duplicate leakage, reaching a 0.625 weighted F1 score on 150 held-out photos.

**Q: How did you measure spatial accuracy for identified buildings?**

I implemented geodesic bearing triangulation across panoramas and matched footprints with PostGIS to OpenStreetMap data. After fixing a cross-view matching bug, the system achieved a 2.52 m median error on 240 buildings compared to a baseline of 7.25 m.

**Q: What was your approach to training Transformer models at Zoho?**

During my ML internship at Zoho, I conducted an in-depth study of Transformer architectures and built a Named Entity Recognition (NER) model from scratch, handling data preprocessing, training, and evaluation.

**Q: How do you handle deployment for ML models?**

I deployed the GEO-CASCADIA vision pipeline on AWS GPU EC2 instances, setting up FastAPI backends, React frontends, and role-based workflows for Commissioner, Zonal, and Field users with ward-level task routing.

**Q: What did you do during your internship at Techknowledgey?**

I worked on a RAG-based document-processing pipeline that extracted text and images from books and compared the output against original sources to flag mismatches and keep retrieval data clean.


## Guard warnings (review before sending)
- email: too long (111 words)