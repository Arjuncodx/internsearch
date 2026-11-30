# Locus - Data Science / ML Intern (enquiry)

- **Score:** 100  |  **Location:** India  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://locus.sh
- **Contact:** careers@locus.sh
- **Send from:** pragadeeswaranss@student.tce.edu
- **Why you fit:** Combines geospatial analysis, deep learning, and vision-language cascades with demonstrated end-to-end deployment.
- **Resume PDF:** `out/resumes/2026-11-30_6d12fc6557432bb6.pdf` (in run artifacts)

## Email
**Subject:** Data Science / ML Intern application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am reaching out to enquire about Data Science or ML Intern opportunities at Locus. I am an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering. I built an end-to-end GeoAI system using YOLOv8, PostGIS, and geodesic triangulation that achieved 2.52 m median error on 240 buildings. The project repo is at https://github.com/coderpragadeeswaran/geo-cascadia. I have also built RAG document pipelines at Techknowledgey and Transformer NER models at Zoho. My resume is attached. Could we set up a short call to discuss intern roles?

Thanks,
Pragadeeswaran
If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
As an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering, I bring practical experience in machine learning, computer vision, and geospatial engineering. In my GEO-CASCADIA project, I built an end-to-end system combining YOLOv8, PostGIS, and geodesic triangulation, achieving 2.52 m median error across 240 buildings. Additionally, I built RAG pipelines during my internship at Techknowledgey and Transformer NER models at Zoho. I am excited to bring these end-to-end ML skills to Locus.
```

## Interview prep
**Q: How did you implement geodesic bearing triangulation for building localization?**

I calculated bearings across multi-view Google Street View panoramas and intersected them in PostGIS to match OpenStreetMap footprints. After fixing a cross-view matching bug, the system achieved 2.52 m median error across 240 buildings.

**Q: Can you explain the architecture of your vision cascade in GEO-CASCADIA?**

I designed a 3-tier cascade linking YOLOv8s for object detection, PaddleOCR for text extraction, and Amazon Nova Lite VLM for confirmation. Pre-labelling with Gemini revealed duplicate leakage between train and validation sets, fixing which resulted in a clean 0.625 weighted F1 score.

**Q: What work did you do with RAG systems during your internship?**

At Techknowledgey, I built a document-processing pipeline for RAG that extracted text and images from books, comparing generated outputs against source texts to identify mismatches and maintain retrieval dataset hygiene.

**Q: How do you detect and fix data leakage in ML pipelines?**

In GEO-CASCADIA, initial evaluation metrics were artificially high due to duplicate photos in training and validation sets. I rebuilt the dataset splits from scratch and evaluated the final detector strictly on 150 held-out photos.

**Q: What experience do you have deploying ML applications?**

I deployed GEO-CASCADIA on AWS GPU EC2 using a FastAPI backend and React frontend. It features role-based access for Commissioner, Zonal, and Field users alongside ward-level task routing.
