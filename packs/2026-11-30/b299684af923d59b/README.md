# Genixbit - AI & Machine Learning Internship

- **Score:** 100  |  **Location:** Ahmedabad, Gujarat  |  **Pay:** not listed  |  **Rounds:** not listed
- **Apply link:** https://genixbit.com/careers/ai-ml-internship-remote
- **Contact:** none found - apply via link
- **Send from:** pragadeeswarands45@gmail.com
- **Why you fit:** Strong background in end-to-end computer vision and AI agent development, specifically demonstrated by deploying a complex geospatial vision system on AWS.
- **Resume PDF:** `profile/resumes/resume_gmail1.pdf` (attached as Pragadeeswaran_Resume.pdf)

## Email
**Subject:** AI & Machine Learning Internship application - Pragadeeswaran (Data Science, TCE)

```
Hi Hiring Team,

I'm interested in the AI & Machine Learning Internship at Genixbit. I have experience building computer vision scripts and AI systems, having deployed GEO-CASCADIA on AWS GPU EC2. This system geolocated 240 buildings with a 2.52 m median error using YOLOv8 and PostGIS (https://github.com/coderpragadeeswaran/geo-cascadia). I'm currently building Insightwell, a conversational AI analyst using a multi-agent panel to improve answer reliability. My resume is attached. Would you be open to a quick chat?

Thanks,
Pragadeeswaran

If you're not the right person for this, just let me know.
```

## Portal cover note
```
I'm interested in the AI & Machine Learning Internship because I have experience deploying vision-based AI systems. For GEO-CASCADIA, I built a vision cascade using YOLOv8 and PaddleOCR that geolocated 240 buildings to a 2.52 m median error. I deployed the full system on AWS GPU EC2 (https://github.com/coderpragadeeswaran/geo-cascadia). I'm currently building Insightwell, which uses a multi-agent panel to make data analysis conversational. My background in computer vision and agentic workflows matches your core team's focus.
```

## Interview prep
**Q: How did you handle the geolocation logic in GEO-CASCADIA?**

I used geodesic triangulation and PostGIS matching against OpenStreetMap footprints. This reduced the median error to 2.52 m across 240 buildings, significantly improving upon the 7.25 m baseline.

**Q: Tell us about your experience with AI agents.**

I'm currently building Insightwell, which uses a multi-agent panel consisting of an analyst, statistician, and skeptic. A judge model resolves contradictions between these agents before presenting findings to the user.

**Q: How did you ensure the quality of your computer vision model?**

In GEO-CASCADIA, I caught train/val duplicate leakage to improve trust. I then rebuilt the vision cascade using YOLOv8s, PaddleOCR, and Nova Lite VLM, achieving a 0.625 weighted F1 on 150 held-out photos.

**Q: What tools do you use for backend and deployment?**

I have used FastAPI and React for building interfaces, with DuckDB, PostgreSQL, and MongoDB for data storage. I deployed the GEO-CASCADIA project on AWS GPU EC2 using role-based workflows.

**Q: How do you validate statistical results in your AI tools?**

In Insightwell, I'm building a self-benchmarking engine. It tests several forecasting and statistical methods on held-out data and only uses those that outperform a simple baseline.

## Gaps (don't claim these; learn or prepare an honest answer)
fine-tuning LLM embeddings