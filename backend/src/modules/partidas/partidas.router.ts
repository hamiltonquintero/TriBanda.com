import { Router } from 'express';
import { authGuard, roleGuard } from '../../middlewares/authGuard';
import * as ctrl from './partidas.controller';

const router = Router();

// ─── RUTAS ESPECÍFICAS PRIMERO (antes de /:torneo_id genérico) ───────────────

// Solicitudes de corrección (Admin)
router.get('/solicitudes-correccion', authGuard, roleGuard('admin'), ctrl.listarSolicitudesCorreccion);

// Autenticadas
router.get('/detalle/:id', authGuard, ctrl.obtenerPartida);
router.get('/planilla/:id', authGuard, ctrl.obtenerPlanilla);
router.get('/marcador/:id', ctrl.obtenerMarcador);
router.get('/jugador/:jugador_id', authGuard, ctrl.historialJugador);

// Admin o Juez
router.post('/', authGuard, roleGuard('admin', 'juez'), ctrl.crearPartida);
router.patch('/:id/reabrir', authGuard, roleGuard('admin', 'juez'), ctrl.reabrirPartida);
router.patch('/:id/rechazar-correccion', authGuard, roleGuard('admin'), ctrl.rechazarCorreccion);
router.patch('/:id/asignar-juez', authGuard, roleGuard('admin', 'juez'), ctrl.asignarJuez);

// Juez o Admin
router.post('/verificar-admin', authGuard, roleGuard('juez', 'admin'), ctrl.verificarAdmin);
router.patch('/:id/iniciar', authGuard, roleGuard('juez', 'admin'), ctrl.iniciarPartida);
router.post('/:id/entrada', authGuard, roleGuard('juez', 'admin'), ctrl.registrarEntrada);
router.post('/:id/marcador', authGuard, roleGuard('juez', 'admin'), ctrl.marcadorAccion);
router.post('/:id/turno', authGuard, roleGuard('juez', 'admin'), ctrl.cambioTurno);
router.patch('/:id/set/:set_numero/finalizar', authGuard, roleGuard('juez', 'admin'), ctrl.finalizarSet);
router.patch('/:id/set/:set_numero/ajustar-admin', authGuard, roleGuard('juez', 'admin'), ctrl.ajustarMarcadorAdmin);
router.patch('/:id/set/:set_numero/desempate', authGuard, roleGuard('juez', 'admin'), ctrl.resolverDesempateSet);
router.patch('/:id/confirmar', authGuard, roleGuard('juez', 'admin'), ctrl.confirmarPartida);
router.post('/:id/solicitar-correccion', authGuard, roleGuard('juez', 'admin'), ctrl.solicitarCorreccion);

// ─── RUTA GENÉRICA AL FINAL ──────────────────────────────────────────────────
router.get('/torneo/:torneo_id', ctrl.listarPartidas);

export default router;
