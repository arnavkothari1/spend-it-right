"""Film the two-minute walkthrough: a scripted run of the real app, with captions and a computer voice.

The voice is Kokoro-82M (Apache 2.0). Put kokoro-v1.0.int8.onnx and voices-v1.0.bin from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 in data/voice/.
"""
import subprocess
import time
from pathlib import Path

import numpy as np
import soundfile
from kokoro_onnx import Kokoro
from playwright.sync_api import sync_playwright

from chat import forward

HERE = Path(__file__).resolve().parent
FPS, RATE, VOICE = 30, 24000, "bf_emma"
STAGE = """<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;width:1280px;height:720px;overflow:hidden;background:#e9eef0;font-family:Inter,sans-serif}
iframe{border:0;width:1280px;height:632px;display:block}#cap{height:88px;background:#13242b;color:#fff;display:grid;place-items:center;font-size:25px;text-align:center;padding:0 60px;line-height:1.3}
#card{position:absolute;inset:0;background:#0b5d6b;color:#fff;display:grid;align-content:center;gap:22px;padding:0 150px}#card h1{font:400 58px/1.15 Georgia,"Noto Serif","DejaVu Serif",serif;margin:0}
#card p{font-size:28px;line-height:1.4;margin:0}[hidden]{display:none!important}</style><iframe src="/app/index.html"></iframe><div id="cap"></div><div id="card"></div>"""


def main():
    www = HERE / "www"
    www.mkdir(exist_ok=True)
    (www / "stage.html").write_text(STAGE)
    server = subprocess.Popen(["python3", "-m", "http.server", "8125", "-d", str(HERE.parent)],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    out = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                            "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(www / "silent.mp4")],
                           stdin=subprocess.PIPE)
    time.sleep(1)
    frames, free_at, lines = 0, 0, []                    # free_at: the frame where the voice has finished
    voices = HERE.parent / "data/voice"
    talker = Kokoro(str(voices / "kokoro-v1.0.int8.onnx"), str(voices / "voices-v1.0.bin"))
    with sync_playwright() as p:
        g = p.chromium.launch(executable_path="/usr/bin/google-chrome").new_page(
            viewport={"width": 1280, "height": 720}, device_scale_factor=1.5, reduced_motion="reduce")
        forward(g)
        g.goto("http://localhost:8125/report/www/stage.html")
        app = g.frame_locator("iframe")
        win = g.frames[1]
        win.wait_for_selector("#goal")
        win.add_style_tag(content="html{scroll-behavior:auto!important;zoom:1.25}#start{padding-top:3vh}")

        def hold(seconds):
            nonlocal frames
            shot = g.screenshot(type="jpeg", quality=92)
            for _ in range(max(1, round(seconds * FPS))):
                out.stdin.write(shot)
                frames += 1

        def speak(text):
            """Start a line once the last one has finished."""
            nonlocal free_at
            if frames < free_at:
                hold((free_at - frames) / FPS)
            sound, rate = talker.create(text, voice=VOICE, speed=1.0, lang="en-gb")
            assert rate == RATE
            lines.append((frames, sound))
            free_at = frames + round((len(sound) / RATE + 0.35) * FPS)

        def say(text, spoken=None):
            speak(spoken or text)
            g.evaluate("t=>{cap.textContent=t;card.hidden=true}", text)

        def card(title, body, seconds, spoken):
            speak(spoken)
            g.evaluate("([t,b])=>{card.hidden=false;card.innerHTML=`<h1>${t}</h1>`+b.map(x=>`<p>${x}</p>`).join('')}", [title, body])
            hold(max(seconds, (free_at - frames) / FPS))

        def write(box, text):
            for i in range(1, len(text) + 1):
                app.locator(box).fill(text[:i])
                hold(2 / FPS)
            hold(0.6)
            win.evaluate("() => document.querySelectorAll('#talk p').forEach(p => p.dataset.old = 1)")
            app.locator(box).press("Enter")
            if box == "#reply":      # a typed message goes to the chat model, which takes a few seconds
                win.wait_for_function("() => document.querySelector('#talk p:not(.me):not([data-old])') && !busy.textContent")
            g.wait_for_timeout(300)

        def scroll(selector, seconds=1.6, top=30):
            a, b = win.evaluate("([s,t])=>[scrollY,s?Math.min(document.querySelector(s).getBoundingClientRect().top+scrollY-t,document.documentElement.scrollHeight-innerHeight):0]", [selector, top])
            n = round(seconds * FPS)
            for i in range(1, n + 1):
                k = i / n
                win.evaluate("y=>scrollTo(0,y)", a + (b - a) * k * k * (3 - 2 * k))
                hold(1 / FPS)

        def tag(selector, text, name):
            # The target may sit inside a closed disclosure, where there is nothing to scroll to.
            win.evaluate("([s,t,n])=>{const e=[...document.querySelectorAll(s)].find(e=>e.textContent.includes(t));e.id=n;"
                         "for(let d=e.closest('details');d;d=d.parentElement.closest('details'))d.open=true}", [selector, text, name])

        card("Spend It Right", ["A brand manager has ₹10 lakh, a new sunscreen and a vague goal.", "Which creators should they pay?"], 6,
             "A brand manager has ten lakh rupees, a new sunscreen, and a vague goal. Which creators should they pay?")
        say("The manager starts with a sentence. No forms, no filters.")
        hold(1)
        write("#goal", "We want to promote our new sunscreen to college students")
        say("It asks one question, because the budget changes the plan.")
        hold(3)
        write("#goal", "10 lakh")
        win.wait_for_selector(".pick")
        win.evaluate("scrollTo(0,0)")
        say("One answer: whom to back, what it costs and the likely range of views.")
        hold(8)
        say("Each forecast comes from a model we trained. The likely range shows how unsure it is.")
        scroll(".pick")
        hold(5)
        tag("#memo h2", "each agent changed", "v1")
        tag("#memo h2", "prove me wrong", "v2")
        say("It plans again without each agent, to show what that agent changed.")
        scroll("#v1", 2.5)
        hold(8)
        say("It says what would prove it wrong, and offers a smaller first round.")
        scroll("#v2")
        hold(4)
        scroll(".first", 1, 200)  # or the reply bar covers the offer
        hold(2)
        say("The manager has a doubt, and says it in their own words.")
        write("#reply", "My boss thinks this is a waste of money. What do I tell them?")
        say("A chat model answers from the plan's figures. Our code still makes the plan.")
        hold(9)
        say("Then finance cuts the budget, and the second pick feels wrong.")
        write("#reply", "Cut the budget to 6 lakh and drop the second one")
        scroll(".changed", 0.8, 10)
        say("Both are done at once, and the top says what changed.")
        hold(6)
        say("Finance gives some back. Hinglish works too.")
        write("#reply", "budget 8 lakh kar do")
        scroll(".changed", 0.6, 10)
        hold(4)
        say("The boss wants 1 crore views. It gives the odds, and what better odds would cost.", "The boss wants one crore views. It gives the odds, and what better odds would cost.")
        write("#reply", "Can we get 1 crore views?")
        hold(8)
        write("#reply", "no")
        say("They keep the plan. They know what to expect, and what could prove it wrong.")
        hold(3)
        write("#reply", "approve")
        say("Approved, and nothing has been sent or paid.")
        hold(3)
        card("Tested once on 4,279 creators it had never met", ["Error 8% lower than each creator's own recent average.", "81% of results landed inside the 80% range.",
             "A smaller, newer dataset did not confirm the gain, and our report says so.", "Creators are shown by number. Prices are simulated. Data: YouNiverse, 2019. Computer voice."], 12,
             "We froze the model, then tested it once, on more than four thousand creators it had never met. Its error was eight percent lower than assuming "
             "each creator repeats their average. A smaller, newer dataset did not confirm that gain, and our report says so.")
        out.stdin.close()
        out.wait()
    track = np.zeros(round((frames / FPS + 1) * RATE), "float32")
    for start, sound in lines:
        i = round(start / FPS * RATE)
        track[i:i + len(sound)] += sound[:len(track) - i]
    soundfile.write(www / "voice.wav", track, RATE)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(www / "silent.mp4"), "-i", str(www / "voice.wav"), "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "128k", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-shortest", "-movflags", "+faststart", str(HERE / "video.mp4")], check=True)
    server.kill()
    print(f"{frames / FPS:.0f} seconds")


if __name__ == "__main__":
    main()
