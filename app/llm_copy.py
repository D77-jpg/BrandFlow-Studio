import json
import re
import urllib.request
from typing import Any, Dict

from app.settings import CONTENT_TEMPLATES, load_brand, load_config


def _build_system_prompt(brand: Dict[str, Any]) -> str:
    bname = brand["name"]
    web = brand.get("website", "")
    pos = brand.get("positioning", "")
    mission = (brand.get("mission") or "").strip()
    oem_only = bool(brand.get("oem_only", brand.get("business_model") == "B2B_OEM"))
    excl = brand.get("exclusions", "")
    comp = (brand.get("compliance_text") or "").strip()
    comp_rule = (
        f'- Include this brand footer note near the end of captions: "{comp}"'
        if comp
        else '- NEVER write self-sabotaging disclaimers like "AI product illustration", "not a factory photo", or "Process illustration; not actual production footage." Write with confident, authentic factory-direct B2B authority.'
    )
    brand_redlines = (brand.get("redlines") or "").strip()
    brand_slogan = (brand.get("slogan") or "").strip()
    redline_block = f"\n   - BRAND HARD REDLINES (ZERO VIOLATION):\n     {brand_redlines}" if brand_redlines else ""
    slogan_line = f'\n   - Official Brand Slogan (use ONLY this slogan when signing off, never invent cheesy slogans): "{brand_slogan}"' if brand_slogan else ""
    oem_rule = (
        f"""4. PURE OEM / ODM BEHIND-THE-SCENES IDENTITY (NON-NEGOTIABLE):
   - {bname} is strictly a behind-the-scenes B2B OEM/ODM partner — we do NOT compete against our clients at consumer retail.
   - Frame headlines, captions, and CTAs around empowering international buyers to build THEIR OWN brand or collection under their own label.
   - Higher Purpose & Mission: {mission or pos}{slogan_line}{redline_block}"""
        if oem_only
        else f"4. Brand Mission: {mission or pos}{slogan_line}{redline_block}"
    )
    lines_summary = ", ".join(f"{x['code']}({x['name']})" for x in (brand.get("product_lines") or [])[:16])

    return f"""You are the Senior Overseas Social Media Director for {bname} ({web}).

BRAND POSITIONING & GUIDELINES (NON-NEGOTIABLE):
1. Brand Profile: {pos}
2. Product Lines: {lines_summary}
3. Strict Exclusions (NEVER promote or mention as products we sell): {excl or 'None'}
{oem_rule}
5. High-Performing Social Standards:
   - YouTube Shorts Title MUST front-load high-intent buyer search keywords in the first 50 characters.
   - Pinterest Title & Description MUST match commercial buyer / private-label founder / gym outfitter search intent.
   - Visual cover headlines MUST be punchy, ultra-short uppercase English (2-4 words per line — ZERO wordy paragraphs).
   - NEVER fabricate fake factory numbers (no invented square meters, no fake production line counts, no unverified curing minutes or price multipliers).
   - NEVER use emojis anywhere in titles, captions, or catalog cards — keep clean authoritative commercial English.
   {comp_rule}
   - ALWAYS include the exact UTM website links provided in the user prompt.

OUTPUT FORMAT:
Return ONLY valid raw JSON matching the exact schema requested. No markdown fences, no commentary."""


def generate_b2b_copy(project: Dict[str, Any], model_override: str = "") -> Dict[str, Any]:
    cfg = load_config()
    brand = load_brand(project.get("brand_id") or "ironhue")
    api_base = cfg["apis"]["deepseek_base_url"].rstrip("/")
    api_key = cfg["apis"]["deepseek_api_key"].strip()
    model = (model_override or cfg["apis"].get("deepseek_model") or "deepseek-flash").strip()

    bname = brand["name"]
    oem_only = bool(brand.get("oem_only", brand.get("business_model") == "B2B_OEM"))
    web = brand.get("website", "https://ironhue.com/").rstrip("/") + "/"
    utm_camp = brand.get("utm_campaign") or f"{brand['id']}_social"
    slug = project.get("slug") or f"post{project.get('issue_no', 1):02d}"
    compliance = (brand.get("compliance_text") or "").strip()
    brand_templates = brand.get("templates") or CONTENT_TEMPLATES
    tpl = next((t for t in brand_templates if t["id"] == project.get("template_id")), brand_templates[0])

    fb_utm = f"{web}?utm_source=facebook&utm_medium=organic_social&utm_campaign={utm_camp}&utm_content={slug}"
    yt_utm = f"{web}?utm_source=youtube&utm_medium=organic_social&utm_campaign={utm_camp}&utm_content={slug}"
    pin_utm = f"{web}?utm_source=pinterest&utm_medium=organic_social&utm_campaign={utm_camp}&utm_content={slug}"
    li_utm = f"{web}?utm_source=linkedin&utm_medium=organic_social&utm_campaign={utm_camp}&utm_content={slug}"
    domain_short = web.replace("https://", "").replace("http://", "").rstrip("/")

    industry = (brand.get("industry") or "").lower()
    if oem_only and industry == "luxury_packaging":
        oem_angle_note = (
            f"- Positioning Angle: PURE B2B OEM/ODM PACKAGING FACTORY DIRECT ({bname}) — emphasize color-matched fabric pouches + rigid gift boxes under one roof, low MOQ from 100 pcs, fast 3-5 day pouch / 5-7 day box sampling, free 24h artwork check, and ISO 9001 / FSC / BSCI / EU PPWR-ready materials for global jewelry, cosmetics, candle and boutique DTC brands."
        )
    elif oem_only:
        oem_angle_note = (
            f"- Positioning Angle: PURE B2B OEM/ODM PARTNER — emphasize manufacturing for the buyer's OWN brand ('Your Logo', 'Your Pantone', 'Your Private Label — we never compete with our clients'), and align closely with the brand mission: {brand.get('mission') or brand.get('positioning', '')}."
        )
    else:
        oem_angle_note = f"- Positioning Angle: Brand showcase for {bname}."

    user_prompt = f"""Generate complete multi-platform English social media copy, punchy visual headlines, and 4 white-background product/catalog spec card summaries for {bname} Campaign #{project.get('issue_no')}:
- Topic: {project.get('title_cn')}
- Product Line: {project.get('sku_code')} | {project.get('sku_name')} ({project.get('sku_cn')})
- Content Template: {tpl['name']} — {tpl['hook_hint']}
{oem_angle_note}
- Operator Brief: {project.get('topic_brief')}
- Exact UTM links to embed verbatim:
  - Facebook: {fb_utm}
  - YouTube: {yt_utm}
  - Pinterest destination_link (keep separately, also reference {domain_short} naturally): {pin_utm}
  - LinkedIn first comment: {li_utm}
- Optional compliance note: {compliance if compliance else 'NONE (Do NOT add any AI illustration or not-factory-photo disclaimer!)'}

Return ONLY a JSON object with these exact keys:
{{
  "cover_kicker": "4-6 words uppercase, e.g. BEHIND YOUR FITNESS BRAND",
  "cover_headline": "2-3 bold uppercase words, e.g. BUILT FOR YOUR BRAND",
  "cover_badge": "2-3 bold uppercase words for accent highlight bar, e.g. PURE OEM FACTORY",
  "cover_steps": "4 concise uppercase terms separated by ' · '",
  "pin_headline": "2 short uppercase lines separated by \\n, max 16 chars/line",
  "pin_sub": "3 concise uppercase specs separated by ' · '",
  "post45_headline": "2 short punchy uppercase lines separated by \\n",
  "post45_sub": "3 concise uppercase selling points separated by ' · '",
  "yt169_kicker": "4-6 uppercase words",
  "yt169_headline": "2-3 uppercase words",
  "yt169_badge": "2-3 uppercase words",
  "yt169_sub": "4 short uppercase tags separated by ' · '",
  "ig_caption": "Full Instagram Reels caption (hook for B2B buyers + OEM manufacturing value + brand mission alignment + CTA {domain_short} + 7-8 relevant hashtags, zero emojis)",
  "fb_caption": "Full Facebook Reels caption (search-friendly B2B OEM first line + value for building YOUR brand + {fb_utm} + 5-6 hashtags, zero emojis)",
  "th_caption": "Short punchy Threads post (under 420 chars, direct behind-the-scenes OEM insight + {domain_short}, zero emojis, never put empty parentheses)",
  "yt_title": "Under 72 chars, front-load private-label / OEM search keywords + | {bname}",
  "yt_desc": "Full YouTube Shorts description + {bname} behind-the-scenes OEM partner note + {yt_utm} + 5-6 hashtags",
  "yt_pinned": "1-2 sentence question inviting brand owners & distributors to share their SKU / custom logo / container needs",
  "pin_title": "Under 85 chars, high-intent Pinterest B2B OEM / custom branding search title",
  "pin_desc": "320-450 chars Pinterest description rich in B2B private-label OEM & commercial sourcing keywords matching this brand's industry",
  "wa_caption": "1-2 concise sentences for WhatsApp Status ending with | {domain_short} (under 150 chars)",
  "li_caption": "Short executive LinkedIn post on OEM reliability, technical craftsmanship and brand mission, pointing to first comment",
  "li_comment": "Short first comment containing {li_utm}",
  "catalog_cards": [
    {{"tag": "SPEC 01", "title": "Short English spec card title", "subtitle": "1-line subtitle", "bullets": ["Point 1", "Point 2", "Point 3", "Point 4"]}},
    {{"tag": "SPEC 02", "title": "Comparison title", "subtitle": "1-line subtitle", "bullets": ["Row 1", "Row 2", "Row 3", "Row 4"]}},
    {{"tag": "SPEC 03", "title": "5 Inputs That Shape Your Quote", "subtitle": "Share these specs for accurate quoting", "bullets": ["1. ...", "2. ...", "3. ...", "4. ...", "5. ..."]}},
    {{"tag": "SPEC 04", "title": "Built For Your Brand", "subtitle": "Consistent private-label finish across every container", "bullets": ["Feature 1", "Feature 2", "Feature 3", "Feature 4"]}}
  ]
}}"""

    body = json.dumps({
        "model": model,
        "messages": [
            {"role": "system", "content": _build_system_prompt(brand)},
            {"role": "user", "content": user_prompt},
        ],
        "response_format": {"type": "json_object"},
        "thinking": {"type": "disabled"},
        "temperature": 0.4,
        "max_tokens": 8192,
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{api_base}/chat/completions",
        data=body,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        raw = json.loads(resp.read().decode("utf-8"))

    content = (raw["choices"][0]["message"].get("content") or "").strip()
    try:
        parsed = json.loads(content)
    except json.JSONDecodeError:
        m = re.search(r"\{[\s\S]*\}", content)
        if not m:
            raise ValueError(f"AI 未返回合法 JSON (finish={raw['choices'][0].get('finish_reason')}): {content[:260]}")
        parsed = json.loads(m.group(0))
    parsed["_model_used"] = model
    parsed["pin_link"] = pin_utm
    return parsed


def rewrite_single_platform_copy(project: Dict[str, Any], field_key: str, action: str = "stronger_hook") -> str:
    cfg = load_config()
    brand = load_brand(project.get("brand_id") or "ironhue")
    api_base = cfg["apis"]["deepseek_base_url"].rstrip("/")
    api_key = cfg["apis"]["deepseek_api_key"].strip()
    model = (cfg["apis"].get("deepseek_model") or "deepseek-flash").strip()

    current_text = (project.get("copy") or {}).get(field_key) or ""
    action_map = {
        "stronger_hook": "Rewrite with a sharper, scroll-stopping B2B OEM buyer opening hook (focused on building YOUR own brand at the factory source) while keeping facts accurate.",
        "shorter": "Tighten and shorten by 25-35% into punchier, scannable lines while keeping the exact website/UTM link and core hashtags.",
        "seo_boost": "Optimize for commercial buyer search intent (stronger B2B OEM / private-label manufacturer / custom logo free-weights keywords) while keeping natural English.",
        "rewrite": "Write a fresh, authoritative behind-the-scenes OEM angle for the same product line and selling points.",
    }
    goal = action_map.get(action, action_map["stronger_hook"])
    prompt = f"""Refine ONLY this single social media field `{field_key}` for {brand['name']} ({brand.get('website')}).
Topic: {project.get('title_cn')} | SKU: {project.get('sku_code')} ({project.get('sku_name')})
Brief: {project.get('topic_brief')}
Current text:
{current_text}

Task: {goal}
Hard rules:
- Preserve any existing URL / UTM parameters verbatim if present.
- NEVER add self-sabotaging disclaimers (no "AI illustration", "not a factory photo", etc.).
- NEVER use emojis or fabricated factory numbers.
- Return ONLY JSON: {{"text": "your refined copy"}}"""

    body = json.dumps({
        "model": model,
        "messages": [
            {"role": "system", "content": _build_system_prompt(brand)},
            {"role": "user", "content": prompt},
        ],
        "response_format": {"type": "json_object"},
        "thinking": {"type": "disabled"},
        "temperature": 0.45,
        "max_tokens": 2048,
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{api_base}/chat/completions",
        data=body,
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = json.loads(resp.read().decode("utf-8"))
    content = (raw["choices"][0]["message"].get("content") or "").strip()
    try:
        parsed = json.loads(content)
    except json.JSONDecodeError:
        m = re.search(r"\{[\s\S]*\}", content)
        parsed = json.loads(m.group(0)) if m else {"text": current_text}
    return (parsed.get("text") or current_text).strip()


def generate_voiceover_script(project: Dict[str, Any]) -> Dict[str, Any]:
    cfg = load_config()
    brand = load_brand(project.get("brand_id") or "ironhue")
    oem_only = bool(brand.get("oem_only", brand.get("business_model") == "B2B_OEM"))
    api_base = cfg["apis"]["deepseek_base_url"].rstrip("/")
    api_key = cfg["apis"]["deepseek_api_key"].strip()
    model = (cfg["apis"].get("deepseek_model") or "deepseek-flash").strip()

    clips = [c for c in (project.get("timeline_clips") or []) if c.get("type") == "video"]
    n_lines = max(4, min(len(clips) if clips else 6, 8))
    clip_summary = "\n".join(
        f"Scene {i+1}: {c.get('label','')} | Title: {c.get('step_title','')} | Detail: {c.get('step_sub','')}"
        for i, c in enumerate(clips)
    ) or "6-scene B2B factory walkthrough: production -> tooling/craft -> QC -> finished OEM samples -> global partnership CTA."

    cta_rule = (
        f"- Frame {brand['name']} strictly as the behind-the-scenes OEM partner building YOUR brand — end the final scene inviting global brands and buyers to build their custom line with {brand['name']} (aligned with mission: {brand.get('mission') or brand.get('positioning', '')[:120]})."
        if oem_only
        else f"- End the final scene with a clear call-to-action mentioning {brand['name']}."
    )

    prompt = f"""Write a tight, authoritative US-English B2B documentary voiceover script for {brand['name']} ({brand.get('website')}).
Topic: {project.get('title_cn')} | Product Line: {project.get('sku_code')} ({project.get('sku_name')})
Brief: {project.get('topic_brief')}
Visual timeline ({n_lines} scenes):
{clip_summary}

Requirements:
- Return exactly {n_lines} concise spoken sentences (1 sentence per scene, 9 to 14 words each, ~3.5-4.5s spoken time each).
- Calm, factual, confident factory-direct documentary tone.
- Start Scene 1 with a sharp B2B buyer hook question or statement.
{cta_rule}
- ZERO emojis, ZERO fabricated numbers, ZERO AI disclaimers.
- Return ONLY JSON: {{"lines": ["Sentence 1...", "Sentence 2...", ...]}}"""

    body = json.dumps({
        "model": model,
        "messages": [
            {"role": "system", "content": _build_system_prompt(brand)},
            {"role": "user", "content": prompt},
        ],
        "response_format": {"type": "json_object"},
        "thinking": {"type": "disabled"},
        "temperature": 0.4,
        "max_tokens": 2048,
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{api_base}/chat/completions",
        data=body,
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = json.loads(resp.read().decode("utf-8"))
    content = (raw["choices"][0]["message"].get("content") or "").strip()
    try:
        parsed = json.loads(content)
    except json.JSONDecodeError:
        m = re.search(r"\{[\s\S]*\}", content)
        parsed = json.loads(m.group(0)) if m else {"lines": []}
    lines = [str(x).strip() for x in (parsed.get("lines") or []) if str(x).strip()]
    return {"lines": lines, "model": model}
