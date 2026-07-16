import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Home from './pages/Home';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Inventario from './pages/Inventario';
import NuevoProducto from './pages/NuevoProducto';
import Ajustes from './pages/Ajustes';
import PuntoDeVenta from './pages/PuntoDeVenta';
import Clientes from './pages/Clientes';
import HistorialVentas from './pages/HistorialVentas';
import Reportes from './pages/Reportes';

function App() {
  return (
    <Router>
      <Routes>
        {/* Ruta pública */}
        <Route path="/login" element={<Login />} />

        {/* Rutas protegidas con Layout */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout>
                <Home />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventario"
          element={
            <ProtectedRoute>
              <Layout>
                <Inventario />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/venta"
          element={
            <ProtectedRoute>
              <Layout>
                <PuntoDeVenta />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/clientes"
          element={
            <ProtectedRoute>
              <Layout>
                <Clientes />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/ajustes"
          element={
            <ProtectedRoute>
              <Layout>
                <Ajustes />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/nuevo-producto"
          element={
            <ProtectedRoute>
              <Layout>
                <NuevoProducto />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/editar-producto/:id"
          element={
            <ProtectedRoute>
              <Layout>
                <NuevoProducto />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/historial-ventas"
          element={
            <ProtectedRoute>
              <Layout>
                <HistorialVentas />
              </Layout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/reportes"
          element={
            <ProtectedRoute>
              <Layout>
                <Reportes />
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Redirección por defecto */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}

export default App;