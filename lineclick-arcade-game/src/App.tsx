import { useEffect } from "react";
import markup from "./markup.html?raw";
import { boot } from "./game.js";

export default function App() {
  useEffect(() => {
    boot();
  }, []);
  return <div id="app" dangerouslySetInnerHTML={{ __html: markup }} />;
}
