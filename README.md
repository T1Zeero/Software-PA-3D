# Simulador PAUT de soldas

Simulador no navegador de inspeção por ultrassom phased array (PAUT) em juntas soldadas, para treino de inspetores.

Abra em: https://t1zeero.github.io/Software-PA-3D/

- Configuração de junta (V, X, bloco), material, cabeçote, cunha, varredura (S-scan/E-scan), ACG/TCG e gate.
- 12 tipos de defeito editáveis e 9 situações de campo prontas.
- Telas: 3D com corte na sonda, S/E-scan, A-scan (retificado ou RF), vistas de topo, lateral e final, cobertura da solda.

Modelo de raios 2D com feixe gaussiano; amplitudes relativas ao furo de referência. Sem build: é só HTML e JavaScript (Three.js r128 via CDN).

# Simulador de radiografia de soldas

Abra em: https://t1zeero.github.io/Software-PA-3D/radiografia/

Fica na pasta `radiografia/`, separado do simulador de ultrassom.

- Técnicas: chapa, panorâmica, parede dupla com vista simples e parede dupla com vista dupla (elipse).
- Fontes: raios X de 60 a 450 kV, Ir-192, Se-75, Co-60 e Yb-169, com atividade, foco e tempo de exposição.
- 18 tipos de defeito e 3 artefatos de filme editáveis, 12 situações de campo e modo de treino com correção do laudo.
- IQI de fios (ISO e ASTM) e de furos, verificação resumida por ASME V e ISO 17636-1.

Modelo: traçado de raios pela geometria da solda, espectro de energias com coeficientes de atenuação do NIST, radiação espalhada por fator de acúmulo aproximado, penumbra geométrica e inerente, curva e granulação do filme. Os tempos de exposição são estimativas e devem ser calibrados com a carta do equipamento.
