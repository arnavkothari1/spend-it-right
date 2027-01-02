"""Build report.pdf. Every test figure is read from ../results, so the report cannot drift from them.

Needs Playwright, Chrome, and the app running from ../app (this script starts it).
"""
import json
import math
import subprocess
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

from chat import forward

HERE = Path(__file__).resolve().parent
R = lambda n: json.loads((HERE.parent / f"results/{n}.json").read_text())
ev, final, plan, lm, old, audit, trend = (R(n) for n in ("evaluation", "final_test", "final_plan_test", "llm_guess", "check_2024", "audit", "trends"))
A, M = final["new_creators"]["all"], final["new_month"]["all"]
pct = lambda x: f"{100 * x:.0f}%"


def errors_chart():
    rows = [("Our model", lm["model_mae"], True), ("Creator's own average", lm["own_average_mae"], False),
            ("Language model's guess", lm["language_model_mae"], False)]
    s = ""
    for i, (name, v, ours) in enumerate(rows):
        y, w = 8 + i * 30, 420 * v
        s += (f'<text x="170" y="{y + 13}" text-anchor="end">{name}</text>'
              f'<path d="M180 {y}h{w - 4:.1f}a4 4 0 0 1 4 4v10a4 4 0 0 1 -4 4h-{w - 4:.1f}z" fill="{"#0b5d6b" if ours else "#9fb0b6"}"/>'
              f'<text x="{188 + w:.1f}" y="{y + 13}">{v:.2f}</text>')
    return f'<svg viewBox="0 0 640 98" role="img" aria-label="Forecast error by method">{s}</svg>'


def plans_chart():
    x = lambda v: 250 + 170 * math.log2(v / 0.8) * 0.9
    s = "".join(f'<line x1="{x(t):.0f}" x2="{x(t):.0f}" y1="4" y2="292" stroke="{"#51646c" if t == 1 else "#dfe6e8"}"/>'
                f'<text class="s" x="{x(t):.0f}" y="308" text-anchor="middle">{t}×</text>' for t in (1, 2, 4))
    y = 18
    for key, title in (("most_followed", "Against the most-followed creators"), ("own_average", "Against each creator's own average"),
                       ("own_average_skewed", "Against own average, allowing for big hits")):
        s += f'<text class="b" x="0" y="{y}">{title}</text>'
        for scheme, name in (("followers", "prices follow followers"), ("views", "prices follow views"), ("blend", "both (used in the app)")):
            y += 22
            p = plan[scheme][key]
            lo, hi = p["times_views_95"]
            s += (f'<text x="190" y="{y + 4}" text-anchor="end">{name}</text>'
                  f'<line x1="{x(lo):.1f}" x2="{x(hi):.1f}" y1="{y}" y2="{y}" stroke="#0b5d6b" stroke-width="2"/>'
                  f'<circle cx="{x(p["times_views"]):.1f}" cy="{y}" r="4.5" fill="#0b5d6b" stroke="#fff" stroke-width="2"/>'
                  f'<text x="{x(hi) + 9:.1f}" y="{y + 4}" >{p["times_views"]:.2f}</text>')
        y += 32
    return f'<svg viewBox="0 0 700 314" role="img" aria-label="Views bought by our plans divided by views bought by other plans">{s}</svg>'


def group(e, name):
    return (f'<tr><td>{name}<td>{e["creators"]:,}<td>{e["model_mae"]:.3f}<td>{e["own_average_mae"]:.3f}'
            f'<td>{pct(e["error_cut"])}<td>{pct(e["inside_80"])}</tr>')


inside = [plan[s]["total_inside_80"] for s in plan]
PAGE = f"""<!doctype html><html lang="en"><meta charset="utf-8"><title>Spend It Right</title><style>
@page{{size:A4;margin:15mm 17mm}}body{{font:10.1pt/1.43 Inter,sans-serif;color:#13242b;margin:0}}
h1{{font:400 25pt/1.15 Georgia,"Noto Serif","DejaVu Serif",serif;margin:0 0 4pt}}h2{{font:400 15pt/1.25 Georgia,"Noto Serif","DejaVu Serif",serif;margin:15pt 0 4pt;break-after:avoid}}
p{{margin:5pt 0}}ul{{margin:4pt 0;padding-left:15pt}}li{{margin:2.5pt 0}}.lead{{font-size:12pt;color:#51646c}}a{{color:#0b5d6b}}
table{{border-collapse:collapse;width:100%;margin:7pt 0;font-size:9.4pt;break-inside:avoid}}th,td{{text-align:left;padding:3.5pt 6pt 3.5pt 0;border-bottom:1px solid #cfd9dd;vertical-align:top}}th{{font-weight:600}}
figure{{margin:8pt 0;break-inside:avoid}}figcaption{{font-size:9.2pt;color:#51646c;margin-top:3pt}}svg{{width:100%;display:block}}svg text{{font:12px Inter,sans-serif;fill:#13242b}}svg text{{paint-order:stroke;stroke:#fff;stroke-width:4px}}svg .s{{fill:#51646c}}svg .b{{font-weight:600}}
img{{width:48%;box-sizing:border-box;border:1px solid #cfd9dd;border-radius:4px}}.box{{border-left:3px solid #f2b134;padding:1pt 0 1pt 10pt;margin:8pt 0;break-inside:avoid}}</style>
<h1>Spend It Right</h1><p class="lead">A planner that turns a brand's goal and budget into a creator plan a manager can question, change and approve.</p>
<p><a href="https://arnavkothari1.github.io/spend-it-right/">Try the planner</a>: arnavkothari1.github.io/spend-it-right<br><a href="https://github.com/arnavkothari1/spend-it-right">Code and steps to reproduce</a>: github.com/arnavkothari1/spend-it-right</p>

<h2>What we found</h2><ul>
<li><b>The trained model forecasts better than the obvious guess.</b> We froze the model, wrote the test down, then ran it once. On {A["creators"]:,} creators it had never met, its error was {pct(A["error_cut"])} lower than assuming each creator repeats their recent average. On a later month it was also {pct(M["error_cut"])} lower.</li>
<li><b>Its ranges can be believed.</b> {pct(A["inside_80"])} of results landed inside the 80% range, and {pct(M["inside_80"])} in the later month.</li>
<li><b>Its plans usually beat buying fame.</b> At the same budget and simulated prices, they brought {plan["views"]["most_followed"]["times_views"]:.2f} to {plan["followers"]["most_followed"]["times_views"]:.2f} times the views of the most-followed creators. The lead is clear under two of three price assumptions.</li>
<li><b>Two results went against us.</b> The forecasting gain was not confirmed on a second, smaller dataset. And a simpler plan, built on own averages with an allowance for big hits, spends about as well as ours.</li></ul>

<h2>What the manager sees</h2>
<p>The manager writes a goal in their own words. The planner asks a question only when the answer would change the plan, such as a missing budget. It replies with one page, led by a number of views to count on (a 9 in 10 chance) and the middle estimate. Then come the picks and "How sure, and why".</p>
<figure><img src="http://localhost:8124/shot.png" alt="The plan page for a sunscreen brand"><figcaption>The top of a plan for "We want to promote our new sunscreen to college students", with ₹10,00,000. Names are removed and creators are numbered, but someone with the source data could match the figures back to channels. Prices are simulated.</figcaption></figure>
<p style="break-after:avoid">The manager then pushes back in plain words. These are the planner's own replies to that plan, in order:</p>
<table><tr><th style="width:30%">The manager says<th>The planner answers</tr>TALK</table>
<p>One message can hold several requests, in English or simple Hinglish. When the data cannot answer, as with sales or viewers' gender, the planner says so. Asked why a creator was picked, it answers from that creator's own figures: why they were chosen and what they cost beside the other picks. The goal, changes and approval are saved in the manager's browser, so a reload keeps them until they start over. Approving sends and pays nothing; it lists the next steps.</p>
<p><b>How it understands and replies.</b> A chat model (gpt-oss-120b, an open model on Cloudflare's free plan) reads each typed message beside the plan's figures. It returns the changes or sums the manager wants, as fixed commands, and a short answer. Our code reads those commands with the same rules it uses for typed text, and does every sum. It throws away a command whose figures the manager did not give or see, and an answer that has a figure from neither the plan nor the message, claims to have acted, or offers what the planner cannot do. These checks are not proof: a real figure could still land in the wrong sentence.</p>
<p>If the model fails, or the free daily allowance (roughly 100 to 150 messages) runs out, rules in English and simple Hinglish answer instead, helped by a small sentence model in the browser (bge-small) and a classifier we trained, and the planner offers choices when unsure. For a product the rules cannot place, the chat model suggests topics. What the manager types is then sent to Cloudflare, and the page says so. Outside the app, {lm["language_model_name"].split("/")[1]} guessed views as a comparison for our model, and wrote test messages.</p>

<h2>Three agents, one answer</h2>
<table><tr><th>Agent<th>What it works out<th>How it shapes the plan</tr>
<tr><td>Influencer Intel<td>Our trained model. Forecasts a creator's next post on a topic, with an 80% range<td>Sets each creator's value, so the plan changes when a forecast changes</tr>
<tr><td>Trend Scout<td>Whether a topic is growing, steady or cooling against its creators' usual views<td>Adds to the forecast only the share of a rise or fall that usually lasts. A cooling topic gets one post, not two</tr>
<tr><td>Campaign Auditor<td>Whether the numbers look unusual (sudden follower jumps, lost views, odd views per follower), and whether recent posts suit the brand<td>A flag lowers the creator's value, allows one post, and caps them at 10% of the budget. A creator the manager insists on can pass that cap, and the plan says so. A loose match lowers their value, and topics to avoid rule them out</tr></table>
<p>When agents disagree, doubts limit how much is at stake rather than banning a creator, and the plan names each case. The page also shows what each agent changed. A flag is a reason to check, not an accusation. Every figure in the plan comes from the data, our model or a stated assumption. The chat model sets none of them.</p>

<h2>Data</h2>
<table><tr><th>Dataset<th>Used for<th>Timing</tr>
<tr><td>YouNiverse (Ribeiro and West, 2021, CC BY 4.0), a subset of 3.4 million YouTube posts from 12,522 channels<td>Training, development and the app. The final test adds {A["creators"]:,} creators from files not opened before<td>Followers and channel totals: weekly, dated. <b>Views of single posts: read once, in October and November 2019</b></tr>
<tr><td>YouTube Videos With View Count Time Series (Gustav Sloth, CC BY 4.0), late 2024<td>A second check only<td>Views read repeatedly after each post</tr></table>
<p>We kept whole files spread evenly across YouNiverse, plus every channel whose titles suggest an Indian audience. The planner treats 1 August 2019 as today.</p>
<div class="box"><b>Recorded later than it should be:</b> a creator's earlier posts carry view counts read after the planning date, so they include some later views. The August test posts were counted typically {final["new_creators"]["days_until_counted"]} days after posting, and the September ones {final["new_month"]["days_until_counted"]}. This affects our model and the own-average baseline alike, but it is a real limit. In the second dataset, follower counts have no recorded date.</div>

<h2>Model</h2>
<p>For each creator we take the average of their last 10 posts, in log views, as their "usual". Gradient-boosted trees then predict how far the next post will land from it, using past views, follower growth, channel momentum, posting pace and how their posts on that topic have done. Three models give the middle and the two ends of the range, and the ends are adjusted on July posts held back from training.</p>
<p>The planned post's topic is the only thing the model knows about it. An earlier version also used the title and length and cut the error by 12%. But a planner has neither in advance, and when we borrowed them from past posts, the largest predicted gains did not come true. We removed them and accepted the smaller, honest gain.</p>
<p>A few posts go very big, and a budget buys the total. So the planner values creators by expected views, not typical views.</p>

<h2>Test results</h2>
<p><b>Later posts.</b> Trained on {ev["train_rows"]:,} posts from January to July 2019, then frozen. Both tests, and what would count as success, were <a href="https://github.com/arnavkothari1/spend-it-right/commit/c6050ac">committed to the repository</a> before we saw any result. Error is the average miss in log10 views, so 0.30 means being out by a factor of two.</p>
<table><tr><th>Creators<th>Number<th>Our error<th>Own average<th>Reduction<th>Inside 80% range</tr>
{group(A, "<b>Final:</b> never met before, first August post")}{group(M, "<b>Final:</b> known creators, first September post")}{group(final["new_month"]["indian_audience"], "&nbsp;&nbsp;of which, titles suggest an Indian audience")}{group(ev["all"], "Development: known creators, first August post")}</table>
<p>On new creators the gain is {A["gain"]:.3f}, with a 95% interval of {A["gain_95"][0]:.3f} to {A["gain_95"][1]:.3f}. The ranges are wide: the top is typically {math.floor(A["typical_range_times"] + 0.5)} times the bottom. Views are hard to predict, and the plan says so.</p>
<figure>{errors_chart()}<figcaption>Forecast error on {lm["creators"]} creators drawn at random (lower is better). The language model, {lm["language_model_name"].split("/")[1]}, was given the creator's history as text. It usually guessed too high. It is a small open model, and a larger one might do better.</figcaption></figure>
<p><b>Spending.</b> We ran 400 random trials on the new creators. In each, every method had the same budget, the same creators and the same simulated prices, and we counted the views their picks really got.</p>
<figure>{plans_chart()}<figcaption>Views from our plans divided by views from other plans. Dots are typical results and lines are 95% intervals, on a doubling scale. Right of 1× is better for us.</figcaption></figure>
<p>Our plans clearly beat the most-followed creators when prices depend on followers, alone or in part. When prices follow recent views, the lead is too small to be sure of. Against own averages, the lead is clear only when prices follow views, and it comes from allowing for big hits: once the own-average plan does the same, the two tie. So <b>the model has been shown to improve forecasts, but not spending beyond that simpler plan.</b> A plan's total landed inside its 80% range in {pct(min(inside))} to {pct(max(inside))} of trials.</p>
<p><b>A second dataset.</b> On {old["creators"]} creators from 2024, with only the features both datasets share, the error was {old["model_mae"]:.3f} against {old["own_average_mae"]:.3f} for own average. That gain is too small to tell from chance. {pct(old["inside_80"])} of results landed inside the 80% range.</p>
<p><b>The other two agents.</b> Only about {pct(trend["share_kept"])} of a topic's rise is left four weeks later (95% interval {pct(trend["share_kept_95"][0])} to {pct(trend["share_kept_95"][1])}), so the planner counts on only that share (measured on the largest 30% of moves, in the months it was fitted on). In past months, it called the direction of the next four weeks correctly {pct(trend["same_direction"])} of the time. Creators with an auditor flag are harder to predict (error {audit["any"]["error"]:.3f} against {audit["none"]["error"]:.3f}), which supports staking less on them.</p>

<h2>Limits</h2><ul>
<li><b>The final test is from the same source and the same year.</b> The new creators are mostly not Indian, because we already had every channel with Indian titles. September covers those. The language-model comparison used development data.</li>
<li><b>The 9 in 10 is not tested on its own.</b> It is the planner's estimate from the model's ranges, treating creators as independent. The spending test checked how often totals landed inside an 80% range, not the lower figure alone.</li>
<li><b>Prices are simulated</b>, and the choice of creators depends on them. Real quotes come first.</li>
<li><b>It predicts views, not sales</b>, from ordinary posts rather than paid ones.</li>
<li><b>The data is from 2019.</b> A live version needs current data, with views recorded on a schedule.</li>
<li><b>Some rules are judgement:</b> how topics suit products, the 10% cap, and a second post being worth 75% of the first. The spending test does not cover them.</li>
<li><b>Audience country is guessed</b> from the language of titles.</li>
<li><b>Creators can be traced.</b> Names are removed and creators are numbered, but someone with the source data could match the figures back to channels.</li>
<li><b>The chat model gets some replies wrong.</b> On 60 new messages written by a language model, by our own reading it answered 47 properly, offered things the planner cannot do in 9 and was wrong in 4. We then tightened its instructions and our checks and re-ran those 13: 10 were fixed. Those fixes are not tested on new messages, answers can differ between runs, and Hinglish is checked only on our own sentences. Every change is shown and can be undone.</li>
<li><b>The spending test uses a simpler planner than the app</b>, without the app's later rules and flags.</li></ul>
<p>The repository's README shows how to reproduce every figure.</p></html>"""


def main():
    www = HERE / "www"
    www.mkdir(exist_ok=True)
    servers = [subprocess.Popen(["python3", "-m", "http.server", port, "-d", str(d)], stderr=subprocess.DEVNULL)
               for port, d in (("8123", HERE.parent / "app"), ("8124", www))]
    time.sleep(1)
    try:
        with sync_playwright() as p:
            linux = "/usr/bin/google-chrome"
            b = p.chromium.launch(**({"executable_path": linux} if Path(linux).exists() else {"channel": "chrome"}))
            g = b.new_page(viewport={"width": 900, "height": 1000}, device_scale_factor=2, reduced_motion="reduce")
            forward(g)
            g.goto("http://localhost:8123/")
            for text in ("We want to promote our new sunscreen to college students", "10 lakh"):
                g.fill("#goal", text)
                g.keyboard.press("Enter")
                g.wait_for_timeout(300)
            g.wait_for_selector(".pick")
            g.add_style_tag(content="#reply-form{visibility:hidden}")
            g.evaluate("document.activeElement.blur()")  # no focus outline in the picture
            m, second = g.locator("#memo").bounding_box(), g.locator(".pick").nth(1).bounding_box()
            g.screenshot(path=www / "shot.png", full_page=True,
                         clip={"x": m["x"] - 16, "y": m["y"], "width": m["width"] + 32, "height": second["y"] - m["y"]})  # rows reach 12px past the column
            g.add_style_tag(content="#reply-form{visibility:visible!important}")
            talk = ""
            for said in ("My boss thinks this is a waste of money. What do I tell them?", "no", "Should I wait?", "no", "Cut the budget to ₹6,00,000", "Can we get 1 crore views?"):
                g.evaluate("() => document.querySelectorAll('#talk p').forEach(p => p.dataset.old = 1)")
                g.fill("#reply", said)
                g.keyboard.press("Enter")
                g.wait_for_function("() => document.querySelector('#talk p:not(.me):not([data-old])') && !busy.textContent")
                g.wait_for_timeout(300)
                answer = " ".join(g.locator(".changed p").all_text_contents()) if said.startswith("Cut") else g.locator("#talk p").last.inner_text()
                talk += "" if said == "no" else f"<tr><td>{said}<td>{answer}</tr>"
            (www / "index.html").write_text(PAGE.replace("TALK", talk))
            g.goto("http://localhost:8124/")
            g.pdf(path=HERE / "report.pdf", prefer_css_page_size=True, print_background=True)
    finally:
        for s in servers:
            s.kill()


if __name__ == "__main__":
    main()
