# Vinfotech - Computer Vision Intern

- **Score:** 100  |  **Location:** Madhya Pradesh  |  **Pay:** Up to ₹15,000.00 per month  |  **Rounds:** not listed
- **Apply link:** https://in.indeed.com/viewjob?jk=9b1b5c5389ae8525
- **Contact:** jobs@vinfotech.com
- **Send from:** pragadeeswarands45@gmail.com
- **Why you fit:** Built and deployed an end-to-end computer vision and spatial measurement pipeline (GEO-CASCADIA) on AWS GPU EC2 that achieved a 2.52 m median localization error.
- **Resume PDF:** `profile/resumes/resume_gmail1.pdf` (attached as Pragadeeswaran_Resume.pdf)

## Email
**Subject:** Computer Vision Intern application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I saw your opening for the Computer Vision Intern role. For your work on image measurements and object detection, I built and deployed an end-to-end vision cascade in GEO-CASCADIA. It turned street imagery into an asset inventory and located buildings to a 2.52 m median error on 240 buildings using geodesic triangulation and PostGIS matching, running live on AWS GPU EC2 (https://github.com/coderpragadeeswaran/geo-cascadia). At Zoho Corporation, I built a Transformer-based Named Entity Recognition (NER) model.

My resume is attached. Would you be open to a quick chat?

Thanks,
Pragadeeswaran
If you're not the right person for this, just let me know.
```

## Portal cover note
```
I built and deployed an end-to-end computer vision system in GEO-CASCADIA, taking Google Street View imagery to create a geolocated asset inventory. The pipeline located buildings to a 2.52 m median error on 240 buildings using geodesic triangulation and PostGIS matching to OSM footprints, and shipped on AWS GPU EC2. At Zoho Corporation, I built a Transformer-based Named Entity Recognition (NER) model. I have experience designing custom datasets, building vision cascades, and deploying them to production.
```

## Interview prep
**Q: How do you obtain physical measurements or coordinates from camera images?**

In GEO-CASCADIA, I extracted asset positions from Google Street View imagery using geodesic triangulation combined with PostGIS matching against OpenStreetMap footprints. This achieved a 2.52 m median localization error across 240 buildings, improving upon a 7.25 m baseline.

**Q: How do you design a vision pipeline for detection and classification tasks?**

For urban asset intelligence, I designed a multi-stage cascade connecting YOLOv8s for detection, PaddleOCR for text extraction, and Amazon Nova Lite VLM for validation. The pipeline achieved a 0.625 weighted F1 score across 150 held-out evaluation images.

**Q: How do you ensure training and evaluation data integrity?**

During the development of GEO-CASCADIA, I caught duplicate image leakage between the training and validation splits. After isolating and re-splitting the datasets cleanly, I retrained and evaluated the cascade to verify its true generalisation performance.

**Q: What is your experience with OCR document or scene text extraction?**

I integrated PaddleOCR into a vision pipeline to read signage and labels directly from street-level imagery. Previously at Techknowledgey, I worked on a RAG-based pipeline that extracts text and images from books and verifies them against the source document.

**Q: How do you deploy computer vision models so users can interact with them?**

I deployed GEO-CASCADIA on an AWS GPU EC2 instance with a FastAPI backend and a React dashboard. I built role-based workflows tailored for Commissioner, Zonal, and Field staff to inspect detected assets.

## Gaps (don't claim these; learn or prepare an honest answer)
CCTV people tracking algorithms (e.g. ByteTrack, DeepSORT), Multi-camera person re-identification (Re-ID), Assembly verification experience, PPE detection experience