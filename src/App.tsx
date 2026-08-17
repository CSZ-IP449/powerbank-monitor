import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { SerialStatusProvider } from "@/contexts/SerialStatusContext";
import Home from "@/pages/Home";
import SerialTest from "@/components/SerialTest";
import ProtocolPanel from "@/components/ProtocolPanel";
import DataLogPanel from "@/components/DataLogPanel";

export default function App() {
  return (
    <SerialStatusProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/serial-test" element={<SerialTest />} />
          <Route path="/protocol" element={<ProtocolPanel />} />
          <Route path="/data-log" element={<DataLogPanel />} />
        </Routes>
      </Router>
    </SerialStatusProvider>
  );
}
