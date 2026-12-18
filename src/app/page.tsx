import { Header } from "../components/Common";
import { ArrowRight, Video, Mic, FileCode2 } from "lucide-react";
export default function Home() {
  return (
    <>
      <Header />
      <main className="hero">
        <section>
          <h1>
            Learn and code
            <br />
            together.
          </h1>
          <p>
            Start a private coding session with your mentor or student. Write
            code, talk and solve problems together.
          </p>
          <div className="row">
            <a className="primary" href="/dashboard?new=1">
              Create a session <ArrowRight size={16} />
            </a>
            <a className="btn" href="/dashboard?join=1">
              Join a session
            </a>
          </div>
        </section>
        <figure className="preview" aria-label="Example coding session">
          <div className="row">
            <FileCode2 size={16} /> Main.java{" "}
            <small className="ml-auto">Java</small>
          </div>
          <pre>
            <b>public class</b> Main {"{\n  "}
            <b>static int</b> <em>sum</em>(<b>int</b>[] nums) {"{\n    "}
            <b>int</b> total = 0;{"\n    "}
            <b>for</b> (<b>int</b> n : nums) {"{\n      "}total += n;
            <i />
            {"\n    }\n    "}
            <b>return</b> total;{"\n  }\n}"}
          </pre>
          <div className="row">
            <Video size={17} />
            <Mic size={17} />
            <span className="ml-auto text-xs">Session preview</span>
          </div>
        </figure>
      </main>
      <footer>CodeRoom &nbsp; / &nbsp; One-on-one coding sessions</footer>
    </>
  );
}
