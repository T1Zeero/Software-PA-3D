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
- Fontes: raios X de 60 a 450 kV, Ir-192, Se-75, Co-60 e Yb-169. Receptores: filme C1 a C6, CR e DR.
- 23 tipos de defeito e 3 artefatos de filme editáveis, 15 situações de campo e modo de treino com correção do laudo.
- Seis processos de soldagem. O defeito que o processo escolhido não gera sai da radiografia, com o motivo (por exemplo, escória no TIG). O mesmo vale para o tipo de junta, a espessura e o receptor, e o defeito nunca fica fora do metal de solda.
- IQI de fios (ISO e ASTM), de furos e de fio duplo. Verificação resumida por ASME V, ISO 17636-1 e ISO 17636-2.
- Laudo resumido por ASME VIII UW-51, ASME B31.3 (cíclico severo), API 1104 e ISO 10675-1, com relatório para imprimir.
- Carta de exposição e curva do receptor calculadas para a técnica atual, e régua sobre a imagem.

## Modelo e limites

Traçado de raios pela geometria da solda, espectro de energias com coeficientes de atenuação do NIST, radiação espalhada por fator de acúmulo aproximado, penumbra geométrica e inerente. Dose, gradiente e granulação dos filmes vêm da ficha pública do fabricante (filmes D2 a D8). Os valores dos detectores digitais são típicos, não de um modelo específico.

O rendimento das fontes foi ajustado a exemplos publicados de exposição, que discordam entre si. O tempo calculado pode errar por um fator de até 2, para mais ou para menos, e deve ser ajustado com uma carta de exposição.

Os critérios de norma são resumos para estudo, feitos a partir de fontes públicas, e não substituem o texto oficial. Nenhuma radiografia, carta ou dado de empresa foi usado.
