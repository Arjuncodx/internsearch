# Entropik - Data Science / ML Intern (enquiry)

- **Score:** 100  |  **Location:** India  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://entropik.io
- **Contact:** marketing@entropik.io
- **Send from:** pragadeeswarands45@gmail.com
- **Why you fit:** Integrated M.Sc. Data Science student with practical experience building vision cascades, Transformer models, and RAG pipelines.
- **Resume PDF:** `out/resumes/2026-11-30_332acb5f61e34324.pdf` (in run artifacts)

## Email
**Subject:** Data Science / ML Intern enquiry - Pragadeeswaran (M.Sc. Data Science, TCE)

```
Hi Hiring Team,

I am reaching out to inquire about Data Science / ML Intern opportunities at Entropik. I am an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering.

I built and deployed an end-to-end Street View GeoAI system (https://github.com/coderpragadeeswaran/geo-cascadia) achieving a 2.52 m median error across 240 buildings. At Zoho, I built a Transformer-based NER model, and at Techknowledgey, I worked on a RAG document-processing pipeline.

My resume is attached. Are you open to a short call this week to discuss potential intern roles?

Thanks,
Pragadeeswaran
If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
I am an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering with practical ML project and internship experience. I built an end-to-end vision cascade and geolocation system (GEO-CASCADIA), achieving a 2.52 m median error on 240 buildings compared to a 7.25 m baseline. Additionally, I built a Transformer-based NER model during my internship at Zoho and worked on a RAG document-processing pipeline at Techknowledgey. I can contribute to model training, evaluation, and end-to-end pipeline deployment.
```

## Interview prep
**Q: Tell me about a complex ML system you built end-to-end.**

I built GEO-CASCADIA, a 3-tier vision cascade (YOLOv8s -> PaddleOCR -> Amazon Nova Lite VLM) that processes Google Street View imagery to catalog urban assets. I resolved duplicate train/val data leakage, yielding a 0.625 weighted F1 score on 150 held-out photos, and deployed it on AWS GPU EC2.

**Q: How did you handle geolocation accuracy in your project?**

I implemented geodesic bearing triangulation across panoramas and matched coordinates to OSM footprints using PostGIS. After fixing a cross-view matching bug, the system achieved a median error of 2.52 m across 240 buildings, improving significantly over the 7.25 m baseline.

**Q: What work did you do with RAG systems during your internship?**

At Techknowledgey, I worked on a RAG-based document-processing pipeline. The system extracts text and images from books and compares them against original sources to flag mismatches, keeping retrieval data clean.

**Q: What experience do you have with Transformer architectures?**

At Zoho Corporation, I studied Transformer architectures in depth and built a Transformer-based Named Entity Recognition (NER) model covering data preprocessing, training, and evaluation.

**Q: How do you identify and fix dataset quality issues?**

In GEO-CASCADIA, I rebuilt the training dataset using Gemini pre-labelling. During evaluation, I caught duplicate leakage between train and validation sets that was artificially inflating early performance metrics before evaluating on a 150-photo held-out set.
