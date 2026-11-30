# Aerospace and Defense Deep Logictech India Pvt LTD - Computer Vision Internship in Ahmedabad at Bioscan

- **Score:** 75  |  **Location:** Jodhpur, Rajasthan  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://talentsjobs.in/computer-vision-internship-in-ahmedabad-at-bioscan-deep-logictech-india-pvt-ltd-1-to-6-years-20805
- **Contact:** none found - apply via link
- **Send from:** pragadeeswarands45@gmail.com
- **Why you fit:** Strong practical computer vision background demonstrated through a deployed 3-tier vision cascade system (YOLOv8, PaddleOCR, VLM) for object detection and visual asset mapping.
- **Resume PDF:** `out/resumes/2026-11-30_b80951a6e0bd1e69.pdf` (in run artifacts)

## Email
**Subject:** Computer Vision Internship application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am writing regarding the Computer Vision Internship position at Deep Logictech India Pvt LTD. I built and deployed an end-to-end computer vision system, GEO-CASCADIA, which processes Google Street View imagery to map urban assets with a 2.52 m median error across 240 buildings. The system uses a 3-tier vision cascade combining YOLOv8s, PaddleOCR, and Amazon Nova Lite VLM. You can inspect the codebase at https://github.com/coderpragadeeswaran/geo-cascadia. My resume is attached for your review. I would appreciate the chance to discuss how my computer vision project background fits your requirements.

Thanks,
Pragadeeswaran
If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
I am submitting my application for the Computer Vision Internship position. I am an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering with practical experience in building computer vision pipelines. In my project GEO-CASCADIA, I built a 3-tier cascade using YOLOv8s, PaddleOCR, and Amazon Nova Lite VLM, achieving a 0.625 weighted F1 score on object detection and 2.52 m median geolocation error on 240 buildings. I have also completed internships focused on NLP and RAG pipelines.
```

## Interview prep
**Q: Can you describe your experience with object detection frameworks like YOLO?**

I used YOLOv8s as the primary layer in a 3-tier vision cascade for urban asset mapping. I rebuilt the training dataset using Gemini pre-labelling, fixed train/val duplicate leakage, and achieved a 0.625 weighted F1 score on a held-out test set of 150 photos.

**Q: How do you handle multi-stage vision pipelines?**

In GEO-CASCADIA, I designed a multi-tier structure: YOLOv8s detected bounding boxes for objects like buildings and poles, PaddleOCR extracted text labels, and Amazon Nova Lite VLM handled nuanced visual verification before passing coordinates to PostGIS.

**Q: How did you prevent data leakage in your model training?**

I identified that duplicate images across train and validation splits were artificially inflating early performance scores. I audited and deduplicated the dataset prior to final training, ensuring strict separation to get an accurate 0.625 F1 score on held-out photos.

**Q: Have you deployed computer vision models to cloud infrastructure?**

Yes, I deployed the GEO-CASCADIA vision application on AWS GPU EC2 instances, setting up FastAPI backend endpoints, role-based access workflows, and ward-level task routing for real-world usage.

**Q: What tools do you use for text extraction from images or documents?**

I used PaddleOCR within my vision cascade to read text from street view scenes. Additionally, during my internship at Techknowledgey, I worked on document-processing pipelines extracting text and images from books for RAG systems.

## Gaps (don't claim these; learn or prepare an honest answer)
1-6 years full-time industry experience