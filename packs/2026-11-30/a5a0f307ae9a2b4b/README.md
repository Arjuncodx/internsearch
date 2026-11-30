# Genentech - PD Data Sciences & Analytics

- **Score:** 75  |  **Location:** ONSITE (South San Francisco, CA USA) Want to find out how data shapes medicines for patients?  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://news.ycombinator.com/item?id=50477398
- **Contact:** none found - apply via link
- **Send from:** pragadeeswarands45@gmail.com
- **Why you fit:** Strong foundation in PyTorch and computer vision pipeline design, with direct experience fixing train/val data leakage and evaluating complex AI cascades.
- **Resume PDF:** `out/resumes/2026-11-30_a5a0f307ae9a2b4b.pdf` (in run artifacts)

## Email
**Subject:** PD Data Sciences & Analytics application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I am applying for the PD Data Sciences & Analytics summer 2027 internship at Genentech. As a Data Science M.Sc. student working extensively with PyTorch and computer vision, your focus on AI algorithm development strongly matches my hands-on experience. In my GEO-CASCADIA project (repo at https://github.com/coderpragadeeswaran/geo-cascadia), I built a multi-tier vision cascade and caught train/val duplicate leakage, reaching a 0.625 weighted F1 score on 150 held-out photos. I have attached my resume and would welcome a short conversation to discuss how my background fits your team.

Best regards,
Pragadeeswaran

If this isn't the right inbox, just tell me and I won't follow up.
```

## Portal cover note
```
I am an Integrated M.Sc. Data Science student at Thiagarajar College of Engineering specializing in PyTorch, deep learning, and computer vision. For my GEO-CASCADIA project, I developed a 3-tier vision cascade using YOLOv8s and Vision-Language Models, resolving data leakage to achieve a 0.625 weighted F1 score on held-out photos. Additionally, I built Transformer-based NER models at Zoho and RAG pipelines at Techknowledgey. I bring strong Python engineering and rigorous data validation skills to Genentech's Data Sciences team.
```

## Interview prep
**Q: How do you ensure data integrity and prevent overfitting when training computer vision models?**

In my GEO-CASCADIA project, I audited the dataset after Gemini pre-labelling and caught duplicate data leakage between training and validation sets. Resolving this leakage ensured accurate evaluation, leading to a realistic final 0.625 weighted F1 score on 150 held-out test photos.

**Q: What experience do you have with PyTorch and custom deep learning architectures?**

During my ML Trainee Internship at Zoho Corporation, I spent time studying Transformer architectures in depth and built a Transformer-based Named Entity Recognition (NER) model from scratch, handling data preprocessing, training, and evaluation.

**Q: How do you design multi-stage or cascading vision models?**

I designed a 3-tier vision cascade combining YOLOv8s for initial object detection, PaddleOCR for text extraction, and Amazon Nova Lite VLM for fine-grained visual intelligence, balancing latency and accuracy across processing steps.

**Q: Can you describe a project where you processed and validated multimodal data?**

At Techknowledgey, I built a RAG-based document-processing pipeline that extracted both text and image data from books and cross-checked output against original source material to flag mismatches and maintain retrieval data quality.

**Q: How do you validate geometric or numerical outputs from your models against ground truth?**

I implemented geodesic bearing triangulation with PostGIS to match imagery features against OpenStreetMap footprints. I benchmarked errors systematically, reducing median error to 2.52 m across 240 buildings compared to a 7.25 m baseline.

## Gaps (don't claim these; learn or prepare an honest answer)
Medical imaging (MRI, CT, OCT, DICOM), Clinical data analysis / outcome assessments, Oncology / Ophthalmology / Neuroscience domain knowledge, Agentic workflows