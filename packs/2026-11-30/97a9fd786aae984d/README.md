# Neysa - Data Science / ML Intern (enquiry)

- **Score:** 100  |  **Location:** India  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://neysa.ai
- **Contact:** hello@neysa.ai
- **Send from:** pragadeeswaran200412@gmail.com
- **Why you fit:** Integrated M.Sc. Data Science student with end-to-end experience building and deploying multi-model vision cascades, RAG pipelines, and AWS-hosted ML systems.
- **Resume PDF:** `out/resumes/2026-11-30_97a9fd786aae984d.pdf` (in run artifacts)

## Email
**Subject:** Data Science / ML Intern application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am reaching out to inquire about Data Science / ML Intern roles at Neysa. As an M.Sc. Data Science student at TCE, I focus on building real-world ML systems. For my project GEO-CASCADIA (https://github.com/coderpragadeeswaran/geo-cascadia), I built and deployed an end-to-end vision cascade system on AWS EC2, achieving 2.52 m median error across 240 buildings. I have also built RAG pipelines at Techknowledgey and Transformer-based NER models at Zoho.

My resume is attached. I would appreciate the chance to discuss potential internship opportunities.

Thanks,
Pragadeeswaran

If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
I am an Integrated M.Sc. Data Science student at TCE with practical experience across computer vision, NLP, and cloud deployment. In my project GEO-CASCADIA, I built and deployed an end-to-end 3-tier vision cascade system on AWS GPU EC2, achieving 2.52 m median error across 240 buildings. Additionally, I built RAG text/image verification pipelines at Techknowledgey and Transformer NER models at Zoho. I bring solid expertise in PyTorch, FastAPI, PostGIS, and AWS to Neysa's ML engineering team.
```

## Interview prep
**Q: Tell me about a complete ML pipeline you designed and deployed.**

I built GEO-CASCADIA, an end-to-end system turning Google Street View imagery into geolocated urban assets. I designed a 3-tier vision cascade combining YOLOv8s, PaddleOCR, and Amazon Nova Lite VLM, triangulated positions using PostGIS and OpenStreetMap footprints, and deployed it on AWS GPU EC2 with FastAPI and React.

**Q: How did you handle data quality and dataset leakage issues in your vision models?**

During GEO-CASCADIA, I rebuilt the training dataset using Gemini pre-labelling and caught a train/val duplicate leakage that was artificially inflating early validation scores. After fixing it, the final object detector achieved a 0.625 weighted F1 score on 150 held-out photos.

**Q: How did you achieve geolocation accuracy in your Street View project?**

I implemented geodesic bearing triangulation across panoramas combined with PostGIS matching to OSM footprints. After resolving a cross-view matching bug, the system achieved a 2.52 m median position error vs OSM on 240 buildings, improving from a 7.25 m baseline, with 67.5% of predictions within 3.5 m.

**Q: What is your experience with RAG and NLP architectures?**

At Techknowledgey, I worked on a RAG document-processing pipeline extracting text and images from books and comparing outputs against source files to flag mismatches. At Zoho, I built a Transformer-based Named Entity Recognition (NER) model covering preprocessing, training, and evaluation.

**Q: What backend and deployment technologies have you used for ML systems?**

I have built APIs using FastAPI, integrated React frontends, and managed data with PostgreSQL and PostGIS. For deployment, I hosted workflows on AWS GPU EC2 with role-based Commissioner, Zonal, and Field access levels.  [check: may include something not in your profile]
