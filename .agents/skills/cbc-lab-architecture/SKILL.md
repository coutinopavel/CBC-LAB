---
name: cbc-lab-architecture
description: Revisa límites de módulos, dirección de dependencias y contratos de integración de CBC-LAB cuando una tarea propone cambios arquitectónicos o comunicación entre módulos.
---
# Arquitectura de CBC-LAB

## Activación y alcance

Usa esta skill para decisiones sobre límites, responsabilidades y contratos en el monolito modular. Para un cambio local dentro de Formatos, usa la skill del motor.

## Procedimiento

1. Lee [Arquitectura](../../../src/ARQUITECTURA_CBC_LAB.md) y [Decisiones](../../../docs/DECISIONS.md). Identifica el módulo, sus consumidores y la fase autorizada.
2. Traza las dependencias desde `src/app` hasta el módulo. Mantén el dominio independiente de React, el navegador y los adaptadores. La interfaz usa contratos de aplicación y la composición conecta adaptadores.
3. Reutiliza contratos existentes. Si un contrato cambia, revisa sus consumidores y la compatibilidad con estados o versiones anteriores.

## Validación y entrega

Revisa los imports afectados y la dirección de dependencias. Si cambió código, ejecuta las validaciones del repositorio y comprueba el flujo normal del módulo. Entrega límites, contratos afectados, decisión, compatibilidad y pendientes.

## Cuándo detenerse

Solicita autorización antes de cambiar la arquitectura aprobada, introducir otra capa tecnológica o adelantar una integración fuera de la fase.
