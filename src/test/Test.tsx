import { useEffect, useState } from "react";
import { useTimer } from "../hooks/useTimer";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useScrollDetect } from "../hooks/useScroll";

export default function Test() {
  const [showPopup, setShowPopup] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const { seconds, running, completed, start, reset } = useTimer(5);

  useScrollDetect(() => {
    if (!running && seconds > 0) {
      start();
    }
  }, resetKey);

  useEffect(() => {
    if (!running && seconds === 0 && !completed) {
      start();
    }
  }, [running, seconds, completed, start]);

  useEffect(() => {
    if (completed) {
      setShowPopup(true);
    }
  }, [completed]);

  const scrollContent = Array.from({ length: 50 }, (_, i) => (
    <div key={i} style={{ padding: "2rem", borderBottom: "1px solid #ccc" }}>
      <h2>Section {i + 1}</h2>
      <p>
        Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
        Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure
        dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non
        proident, sunt in culpa qui officia deserunt mollit anim id est laborum. Sed ut perspiciatis unde omnis iste natus error sit
        voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi
        architecto beatae vitae dicta sunt explicabo. Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit.
      </p>
    </div>
  ));

  return (
    <>
      <div style={{ position: "fixed", top: "1rem", right: "1rem", zIndex: 9999 }}>
        <div
          style={{
            width: "150px",
            height: "150px",
            backgroundColor: running ? "#ef4444" : "#22c55e",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "3rem",
            color: "white",
            fontWeight: "bold",
            borderRadius: "50%",
          }}
        >
          {seconds}
        </div>
      </div>

      <div style={{ padding: "2rem" }}>
        <h1>Scroll Test Page</h1>
        <p>Scroll down to trigger the timer. Timer starts when you first scroll.</p>
        <div style={{ marginTop: "1rem", display: "flex", gap: "0.5rem" }}>
          <button onClick={start} disabled={running || seconds === 0}>Start</button>
          <button onClick={() => { reset(); setResetKey((k) => k + 1); }}>Reset</button>
        </div>
      </div>

      {scrollContent}

      <Dialog open={showPopup} onOpenChange={setShowPopup}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Get 10% Off Your First Order!</DialogTitle>
            <DialogDescription>
              Sign up now and receive an exclusive 10% discount on your first purchase.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Button onClick={() => setShowPopup(false)} className="w-full">
              Sign Up Now
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}