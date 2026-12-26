import { WorkOrderSearch } from './pages/WorkOrderSearch';
import { NewWorkOrder } from './pages/NewWorkOrder';
import { WorkOrderDetail } from './pages/WorkOrderDetail';
import { MaterialReservation } from './pages/MaterialReservation';
import { WorkPlanning } from './pages/WorkPlanning';
import { WorkOrderOutcomes } from './pages/WorkOrderOutcomes';
import { OpenLots } from './pages/OpenLots';
import { QualityLot } from './pages/QualityLot';
import { PieceInspection } from './pages/PieceInspection';
import { Machines } from './pages/Machines';
import { MachinePage } from './pages/MachinePage';
import { StoppedMachines } from './pages/StoppedMachines';
import { Component, type ReactNode } from 'react';
import { Link, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { RoleGate } from './auth/RoleGate';
import { RequireSession } from './auth/RequireSession';
import { Home } from './pages/Home';
import { Callback } from './pages/Callback';
import { Diagnostics } from './pages/Diagnostics';
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <main><h1>Impossibile mostrare la pagina</h1><p>Ricarica la pagina per riprovare.</p><a href="/">Torna all’inizio</a></main> : this.props.children; }
}
export function App() {
  return <ErrorBoundary><Layout><RoleGate><Routes>
    <Route path="/" element={<Home />} />
    <Route path="/auth/callback" element={<Callback />} />
    <Route path="/diagnostica" element={<RequireSession><Diagnostics /></RequireSession>} />
    <Route path="/commesse" element={<RequireSession><WorkOrderSearch /></RequireSession>} />
    <Route path="/commesse/nuova" element={<RequireSession><NewWorkOrder /></RequireSession>} />
    <Route path="/commesse/:orderId" element={<WorkOrderDetail />} />
    <Route path="/commesse/:orderId/lavorazioni" element={<WorkPlanning />} />
    <Route path="/commesse/:orderId/riserve/:requestId" element={<MaterialReservation />} />
    <Route path="/commesse/:orderId/esiti" element={<WorkOrderOutcomes />} />
    <Route path="/qualita" element={<RequireSession><OpenLots /></RequireSession>} />
    <Route path="/qualita/commesse/:orderId" element={<QualityLot />} />
    <Route path="/qualita/commesse/:orderId/pezzi/:pieceId" element={<PieceInspection />} />
    <Route path="/manutenzione" element={<RequireSession><Machines /></RequireSession>} />
    <Route path="/manutenzione/macchine/:machineId" element={<MachinePage />} />
    <Route path="/macchine-ferme" element={<RequireSession><StoppedMachines /></RequireSession>} />
    <Route path="*" element={<section><h1>Pagina non trovata</h1><p>Il collegamento richiesto non è disponibile.</p><Link to="/">Torna all’inizio</Link></section>} />
  </Routes></RoleGate></Layout></ErrorBoundary>;
}
