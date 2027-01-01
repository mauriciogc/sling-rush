# Mecánicas

Español · [English](../en/MECHANICS.md)

Todo lo que tiene Sling Rush y por qué está ahí. Para conocer el juego, ve el [README](../../README.md); cómo está programado, en [Desarrollo](DESARROLLO.md).

- [Las reglas detrás](#las-reglas-detrás)
- [Cómo te mueves](#cómo-te-mueves)
- [Aros](#aros)
- [Poderes](#poderes)
- [Tramos](#tramos): [Velocidad](#velocidad), [Fortaleza](#fortaleza), [Pradera](#pradera), [Los Rápidos](#los-rápidos), [Las Alturas](#las-alturas)
- [Conectores](#conectores)
- [Tu carrera y La tuya](#tu-carrera-y-la-tuya)
- [Lo que se quitó](#lo-que-se-quitó)

## Las reglas detrás

Cada cosa del juego tuvo que pasar por aquí:

- **Al final, es velocidad.** La idea de partida fue "como si Mario Kart, Fall Guys, una carrera de canicas y F-Zero tuvieran un hijo".
- **"¿Cómo llegué aquí?", nunca "no puedo pasar de aquí".** Un golpe cuesta alrededor de un segundo y no te detiene.
- **Nada te pega por la espalda.** Todo obstáculo se ve venir, de frente o de lado. Por atrás solo llegan jalones y poderes.
- **Solo te caes en rampas y huecos.** Las orillas te detienen.
- **Un color, un significado.** Verde acelera, rojo ladrillo golpea, morado es un aro, café es lodo y te frena, y solo el agua parece agua.
- **Saltar no es más rápido que rodar**, salvo en Lomas, a propósito.
- **Que no se sienta repetido.** Casi todos los tramos tienen variantes, y cada carrera los mezcla.

## Cómo te mueves

| | Qué hace | Por qué |
|---|---|---|
| **Rodar** | Aceleras y giras. Con la velocidad, la bolita se estira y la cámara se abre | La sensación de velocidad viene más de eso que del número |
| **Doble salto** | Dos seguidos como máximo, el segundo más bajo | Para corregir un error, no para irse volando |
| **Manita** | Se agarra de un aro o del rival de adelante y te jala. Si sueltas a tiempo, sales disparado | Es lo que le da nombre al juego: eres tú y tu liga |
| **Látigo** | Agarra a un rival que ya va jalado por algo: la cadena te avienta todavía más | Premia colgarse de quien va ganando |
| **Turbos en cadena** | Cada turbo que tomas sin fallar te deja más rápido que el anterior | Una línea que vale la pena aprenderse |

## Aros

Son morados con una banda crema, iguales en todos los biomas.

- **Los buenos** están donde hay algo que jalar: una curva que rodear o un hueco que cruzar. Nunca de adorno.
- **El tramposo** tiene dos bandas, y es lo único que lo delata. Te da vueltas y te avienta a donde sea: a una trampa, al lodo o muy adelante. Es absurdo e impredecible a propósito.

## Poderes

Salen de las cápsulas amarillas. Llevas uno a la vez y lo usas cuando quieras. Las cápsulas van en partes tranquilas, para que agarrar una no sea otra trampa.

| | Qué hace | Por qué |
|---|---|---|
| **Gigante** | Cinco veces más grande durante 5 segundos. Las trampas no te hacen nada | El más absurdo de todos, y el primero que se hizo |
| **Pelota** | Una pelota de playa enorme que avanza botando y aplasta a quien le caiga | Atacar hacia adelante con algo que se ve venir por su sombra |
| **Turbo** | Un globo en cada mano que se desinfla y te empuja | El tamaño del globo te dice cuánto queda |
| **Burbuja** | Aguanta un golpe por ti y truena | Se guarda para el peor momento |
| **Reloj** | Todos los que van adelante se mueven en cámara lenta 3 segundos | Para quien va atrás. Frena su tiempo, no su camino, así que nadie se cae por su culpa |
| **Chicle** | Se le pega al de adelante. Cada salto se quita un pedazo | No lo explica nadie: lo descubres brincando desesperado |
| **Bomba** | Tú eres la bomba: una onda sale alrededor y aplasta a los cercanos | Se libra saltándola |
| **Jabón** | Dejas un camino de espuma; quien lo pisa da vueltas | Se rodea, no se salta |

Quien va en primer lugar no recibe pelota, reloj ni chicle: necesitan a alguien adelante.

## Tramos

Son 43, en cinco biomas. La Salida y el Final van siempre; los demás cambian en cada carrera.


### Velocidad

Asfalto oscuro, muros petróleo y barandal marfil, con islas y molinos al fondo. Aquí casi todo es correr, girar y volar.

<table>
<tr><td width="270"><img src="../../src/pics/salida-original.webp" alt="Salida" width="250"></td><td><b>Salida</b><br>Los ocho arrancan juntos, con semáforo, y el camino se hunde justo adelante.<br><br><i>Por qué:</i> Que al arrancar no veas todo lo que viene. La resortera y la máquina de chicles te avientan; el clavado es un precipicio.<br><br><sub>Variantes: clavado, máquina de chicles, resortera</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/eses.webp" alt="Eses" width="250"></td><td><b>Eses</b><br>Curvas amplias de lado a lado, con un aro por dentro de cada una.<br><br><i>Por qué:</i> Es donde se aprende a usar la manita: soltar un aro y alcanzar el siguiente.<br><br><sub>Variantes: canto, manos</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/rampa.webp" alt="Rampa" width="250"></td><td><b>Rampa</b><br>Bajada, rampa y un hueco que saltar.<br><br><i>Por qué:</i> El primer salto grande. En zancadas son varios seguidos, cada uno corrido a un lado, para apuntar en el aire.<br><br><sub>Variantes: rizo, zancadas</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/vuelta-en-u.webp" alt="Vuelta en U" width="250"></td><td><b>Vuelta en U</b><br>La pista da la vuelta completa.<br><br><i>Por qué:</i> Castiga ir abierto y premia el aro de en medio. En el paredón subes por la pared y giras arriba.<br><br><sub>Variantes: horquillas, paredón</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/hueco.webp" alt="Hueco" width="250"></td><td><b>Hueco</b><br>La pista se corta y sigue más abajo; un aro cuelga encima.<br><br><i>Por qué:</i> Convertir una caída en una decisión: saltar o columpiarte.<br><br><sub>Variantes: vigas, lianas</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/doble-helice.webp" alt="Doble hélice" width="250"></td><td><b>Doble hélice</b><br>El piso se parte en dos pistas que se enroscan, una de cabeza sobre la otra.<br><br><i>Por qué:</i> Dos caminos igual de buenos que se ven todo el tiempo. Es el único lugar donde se puede planear.<br><br><sub>Variantes: limpia, lodo</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/sacacorchos.webp" alt="Sacacorchos" width="250"></td><td><b>Sacacorchos</b><br>El piso gira por completo y tú con él, pegado.<br><br><i>Por qué:</i> Puro efecto de velocidad, sin estorbos. Diez turbos en zigzag premian moverse.<br><br><sub>Variantes: partido, turbos</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/tubo-por-fuera.webp" alt="Tubo por fuera" width="250"></td><td><b>Tubo por fuera</b><br>Ruedas alrededor de un cilindro, sin caerte por rápido que vayas.<br><br><i>Por qué:</i> Ir por debajo del camino se siente imposible. Seguir los turbos te lleva ahí solo.<br><br><sub>Variantes: zigzag, corta, espiral</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/tubo.webp" alt="Tubo" width="250"></td><td><b>Tubo</b><br>El piso se cierra en un tubo y se puede rodar por el techo.<br><br><i>Por qué:</i> Si todo el tubo es piso, esquivar deja de ser izquierda o derecha.<br><br><sub>Variantes: trampas, mezcla, pétalos</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/espiral.webp" alt="Espiral" width="250"></td><td><b>Espiral</b><br>Una curva enorme e inclinada que pasa por debajo de sí misma y acaba volando.<br><br><i>Por qué:</i> Se elige camino: por dentro es más corto, entre postes; por fuera es más largo, con turbos.<br><br><sub>Variantes: abierta, embudo, larga, delgada</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/aspas.webp" alt="Aspas" width="250"></td><td><b>Aspas</b><br>Brazos bajos que giran y se saltan.<br><br><i>Por qué:</i> Un obstáculo que se entiende de un vistazo. En el reloj son manecillas gigantes; en engranes giran juntos.<br><br><sub>Variantes: engranes, reloj</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/media-luna.webp" alt="Media luna" width="250"></td><td><b>Media luna</b><br>Medio tubo con pelotas enormes que se columpian de pared a pared.<br><br><i>Por qué:</i> Lo gigante da risa y se ve venir. Te aplastan, pero sigues rodando.<br><br><sub>Variantes: mezcladas, corta, chicas con curvas, larga, pares con curvas, con curvas, pares, muchas chicas</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/vuelo-de-arcos.webp" alt="Vuelo de arcos" width="250"></td><td><b>Vuelo de arcos</b><br>Una rampa y cinco arcos verdes en el aire; cada uno te lanza al siguiente.<br><br><i>Por qué:</i> Volar sin complicaciones: solo te alineas de lado.<br><br><sub>Variantes: barrida, corta</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/flechas.webp" alt="Flechas" width="250"></td><td><b>Flechas</b><br>Un piso de losetas que te llevan a donde apuntan.<br><br><i>Por qué:</i> Suerte y coraje: ver a otro pasar mientras a ti te regresan. Siempre hay dos columnas rápidas.<br><br><sub>Variantes: por pisos, de regreso, de lado a lado</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/ventiladores.webp" alt="Ventiladores" width="250"></td><td><b>Ventiladores</b><br>Viento de lado contra postes y lodo, y luego uno que te levanta.<br><br><i>Por qué:</i> Lo que te mueve no se toca, así que hay que corregir antes.<br><br><sub>Variantes: zigzag, pegados</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/caracol.webp" alt="Caracol" width="250"></td><td><b>Caracol</b><br>Vueltas cerradas hacia abajo, una sobre otra.<br><br><i>Por qué:</i> Girar y girar cada vez más rápido. En rampas hay un salto por vuelta; en escalones es una escalera de caracol.<br><br><sub>Variantes: escalones, rampas</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/los-cables.webp" alt="Los Cables" width="250"></td><td><b>Los Cables</b><br>Se acaba el piso y bajas colgado de rieles, brincando de uno a otro.<br><br><i>Por qué:</i> Cambiar las reglas casi al final: nadie se cae, pero un riel que termina te cuesta tiempo.<br><br><sub>Variantes: relevos, trenza, columpio</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/final-original.webp" alt="Final" width="250"></td><td><b>Final</b><br>Una bajada fuerte, un salto y la recta a la meta.<br><br><i>Por qué:</i> Que se pueda ganar o perder en los últimos metros. Pasando la meta, los ocho llegan a una plaza redonda.<br><br><sub>Variantes: piano, embudo, zigzag</sub></td></tr>
</table>

### Fortaleza

Piedra color arena, almenas y castillos de techo morado. Es el bioma de los obstáculos.

<table>
<tr><td width="270"><img src="../../src/pics/pinball.webp" alt="Pinball" width="250"></td><td><b>Pinball</b><br>Un campo de postes por donde rebotar.<br><br><i>Por qué:</i> Encontrar hueco a toda velocidad. En el camino hay una ruta limpia que serpentea entre ellos.<br><br><sub>Variantes: camino</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/plataformas.webp" alt="Plataformas" width="250"></td><td><b>Plataformas</b><br>Placas que se deslizan de lado a lado, con otro piso abajo.<br><br><i>Por qué:</i> Fallar no te saca: caes al piso de abajo y sigues. Si ves el frente de la placa, se salta; si no, se rueda.<br><br><sub>Variantes: pozo, montaña</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/colores.webp" alt="Colores" width="250"></td><td><b>Colores</b><br>Arcos que te pintan de azul o amarillo, y filas de turbos de los dos colores.<br><br><i>Por qué:</i> Los tuyos te empujan y los otros te frenan: hay que leer lo que viene y cambiar a tiempo.<br><br><sub>Variantes: con curvas, larga, corta</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/ola.webp" alt="Ola" width="250"></td><td><b>Ola</b><br>Un piso de losetas que viene hacia ti en olas.<br><br><i>Por qué:</i> Es ritmo: un salto por cresta.<br><br><sub>Variantes: dos juegos, rápidas, pocas y grandes</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/prensas.webp" alt="Prensas" width="250"></td><td><b>Prensas</b><br>Bloques que caen del techo; el piso se pone rojo antes.<br><br><i>Por qué:</i> Te aplastan, pero sigues rodando plano. En el mosaico, grandes y chicos caen a destiempo y las sombras guían.<br><br><sub>Variantes: mosaico, larga</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/puertas.webp" alt="Puertas" width="250"></td><td><b>Puertas</b><br>Hileras de puertas que se abren y cierran solas.<br><br><i>Por qué:</i> Una cerrada te regresa. En corre, el hueco va pasando de puerta en puerta.<br><br><sub>Variantes: corre</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/canones.webp" alt="Cañones" width="250"></td><td><b>Cañones</b><br>Entras rodando y te escupe solo, siempre al mismo lugar.<br><br><i>Por qué:</i> Sin apuntar ni apretar nada: es un vuelo gratis. El gigante ocupa todo el camino.<br><br><sub>Variantes: bocas, pozo, relevo, gigante</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/cornisa.webp" alt="Cornisa" width="250"></td><td><b>Cornisa</b><br>Un camino pegado a la muralla, bajo martillos que se columpian.<br><br><i>Por qué:</i> Medir el tiempo con algo enorme. Un martillazo te manda de pared a pared.<br><br><sub>Variantes: gigantes, pozo, rota, cierra</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/el-asedio.webp" alt="El Asedio" width="250"></td><td><b>El Asedio</b><br>Bajas por las murallas mientras los cañones disparan adelante de ti.<br><br><i>Por qué:</i> Las balas se quedan clavadas y dibujan el camino, hasta que la siguiente descarga lo cambia.<br><br><sub>Variantes: descargas, ligera, corredor, pozo</sub></td></tr>
</table>

### Pradera

Tierra dorada, pasto y madera. Es el bioma de las cosas grandes que ruedan, brincan y corren.

<table>
<tr><td width="270"><img src="../../src/pics/botadores.webp" alt="Botadores" width="250"></td><td><b>Botadores</b><br>Placas que tiemblan y te avientan al aire.<br><br><i>Por qué:</i> El temblor avisa: se esquivan o se aprovechan.<br><br><sub>Variantes: larga</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/balanza.webp" alt="Balanza" width="250"></td><td><b>Balanza</b><br>Un piso que se inclina hacia donde está la mayoría.<br><br><i>Por qué:</i> La única trampa que son los demás. En medio, tantito de más y se va solo.<br><br><sub>Variantes: dos seguidas, larga</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/rodillo.webp" alt="Rodillo" width="250"></td><td><b>Rodillo</b><br>Troncos gigantes que ruedan de pared a pared.<br><br><i>Por qué:</i> Te arrastran de lado y te sueltan más lento. Trae además un aro falso, para tentarte.<br><br><sub>Variantes: dos aros, mezclados, seguidos, enormes</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/cruce.webp" alt="Cruce" width="250"></td><td><b>Cruce</b><br>Ocho carriles de cosas enormes que cruzan sin parar.<br><br><i>Por qué:</i> Como cruzar una avenida. Si te pegan, sales rodando hacia adelante.<br><br><sub>Variantes: con curvas, larga, corta</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/hongos.webp" alt="Hongos" width="250"></td><td><b>Hongos</b><br>Un pasillo de hongos que te botan hacia arriba.<br><br><i>Por qué:</i> Cada bote cuesta tiempo, así que lo bueno es pasar sin tocarlos.<br><br><sub>Sin variantes: así funcionó mejor</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/la-estampida.webp" alt="La estampida" width="250"></td><td><b>La estampida</b><br>Rebaños de borregos que corren contigo, más lento que tú.<br><br><i>Por qué:</i> Se pasan por arriba, brincando de lomo en lomo.<br><br><sub>Variantes: juntos, corta</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/lomas.webp" alt="Lomas" width="250"></td><td><b>Lomas</b><br>La pista sube y baja en siete olas cada vez más largas.<br><br><i>Por qué:</i> Es el único lugar donde saltar bien da velocidad: brincas al pie de una y caes en la espalda de la otra.<br><br><sub>Variantes: corta</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/aspas-altas.webp" alt="Aspas altas" width="250"></td><td><b>Aspas altas</b><br>Aspas rojas demasiado altas para saltarlas.<br><br><i>Por qué:</i> Ningún carril está siempre libre. Si te pegan tres veces seguidas, te pasan por arriba para que nadie se atore.<br><br><sub>Variantes: bosque, tres brazos</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/la-ladera.webp" alt="La Ladera" width="250"></td><td><b>La Ladera</b><br>Una montaña abierta, muy empinada, con árboles y tocones.<br><br><i>Por qué:</i> Sin carriles: bajas por donde quieras.<br><br><sub>Variantes: en hileras, claros, tupido</sub></td></tr>
</table>

### Los Rápidos

Un cañón con río. El agua oscura es la rápida.

<table>
<tr><td width="270"><img src="../../src/pics/rio-bravo.webp" alt="Río bravo" width="250"></td><td><b>Río bravo</b><br>Flotas río abajo entre piedras y acabas en una cascada.<br><br><i>Por qué:</i> Leer el agua: lo oscuro corre más. Las piedras están donde más conviene ir.<br><br><sub>Variantes: vueltas, rápidos, zigzag, vueltas y rápidos</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/torrente.webp" alt="Torrente" width="250"></td><td><b>Torrente</b><br>Un tubo lleno de agua que te lleva más rápido que nada.<br><br><i>Por qué:</i> Solo esquivar, sin turbos ni frenos.<br><br><sub>Variantes: mixta, barras, a los lados</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/el-delta.webp" alt="El Delta" width="250"></td><td><b>El Delta</b><br>El río se abre en brazos entre islas y se vuelve a juntar.<br><br><i>Por qué:</i> Escoger brazo antes de verlo completo: el rápido tiene más piedras.<br><br><sub>Variantes: cañadas, abanico, trenza</sub></td></tr>
</table>

### Las Alturas

Roca azul flotando entre nubes. Aquí casi no hay piso.

<table>
<tr><td width="270"><img src="../../src/pics/salto-al-vacio.webp" alt="Salto al vacío" width="250"></td><td><b>Salto al vacío</b><br>Caída casi vertical entre plataformas.<br><br><i>Por qué:</i> La más rápida. En la doble caída hay un tubo de agua entre una y otra: un cambio de mundo de un segundo.<br><br><sub>Variantes: doble caída, rendijas, clavado, remolino</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/vuelo-libre.webp" alt="Vuelo libre" width="250"></td><td><b>Vuelo libre</b><br>Sin piso: vuelas solo y tú diriges, pasando por aros.<br><br><i>Por qué:</i> Descansar del suelo sin descansar de la velocidad.<br><br><sub>Variantes: cañón, picada, ojo de aguja</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/la-tormenta.webp" alt="La Tormenta" width="250"></td><td><b>La Tormenta</b><br>El mismo vuelo, sin aros y con lluvia: manda el viento.<br><br><i>Por qué:</i> Las corrientes son túneles. Meterte en una te lleva entre las rocas.<br><br><sub>Variantes: remolino, arriba y abajo, lado a lado</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/la-alfombra.webp" alt="La Alfombra" width="250"></td><td><b>La Alfombra</b><br>Una alfombra voladora sobre el camino, y nubes que soplan para tirarte.<br><br><i>Por qué:</i> Arriba vas más rápido. Si te caes sigues por abajo, y unos ventiladores te regresan.<br><br><sub>Variantes: a brincos, ventarrón, eses</sub></td></tr>
</table>

## Conectores

Unen dos tramos con un cambio de mundo repentino, corto y limpio, sin nada que esquivar. Sale uno por carrera cuando mucho, y a veces ninguno, para que sorprenda.

<table>
<tr><td width="270"><img src="../../src/pics/hoyo.webp" alt="Hoyo negro" width="250"></td><td><b>Hoyo negro</b> (Velocidad)<br>El camino se rompe en pedazos, te traga y sales en otro bioma.</td></tr>
<tr><td width="270"><img src="../../src/pics/pozo-aire.webp" alt="Pozo" width="250"><br><img src="../../src/pics/pozo-agua.webp" alt="Pozo" width="250"><br><img src="../../src/pics/pozo-flechas.webp" alt="Pozo" width="250"></td><td><b>Pozo</b> (Fortaleza)<br>Se acaba el piso y caes por una torre. Te sacan aros turbo, agua o flechas.</td></tr>
<tr><td width="270"><img src="../../src/pics/cascada-cresta.webp" alt="Cascada al revés" width="250"><br><img src="../../src/pics/cascada-cueva.webp" alt="Cascada al revés" width="250"><br><img src="../../src/pics/cascada-pez.webp" alt="Cascada al revés" width="250"></td><td><b>Cascada al revés</b> (Los Rápidos)<br>El agua sube por la montaña y tú con ella. Sales por la cresta, por una cueva o a través de un pez gigante.</td></tr>
<tr><td width="270"><img src="../../src/pics/madeja-lomas.webp" alt="La Madeja" width="250"><br><img src="../../src/pics/madeja-nudo.webp" alt="La Madeja" width="250"></td><td><b>La Madeja</b> (Pradera)<br>Una bola de estambre rueda adelante y va haciendo el camino mientras se desenrolla.</td></tr>
</table>

## Tu carrera y La tuya

- **Tu carrera:** eliges hasta 11 tramos, su orden, sus variantes y un conector. También sirve en una sala con amigos.
- **La tuya:** una novena bolita que pintas tú, con 16 sabores y 11 dibujos, todos de helado y dulces. El dibujo rueda; la cara no.
- **Rivales:** Fácil, Normal, Difícil y Superdifícil, para que se divierta quien apenas empieza y quien ya se la sabe.

## Más fotos

<p>
  <img src="../../src/pics/salida-resortera.webp" alt="Salida: la resortera" title="Salida: la resortera" width="32%">
  <img src="../../src/pics/salida-maquina.webp" alt="Salida: la máquina de chicles" title="Salida: la máquina de chicles" width="32%">
  <img src="../../src/pics/salida-clavado.webp" alt="Salida: el clavado" title="Salida: el clavado" width="32%">
  <img src="../../src/pics/final-embudo.webp" alt="Final: el embudo" title="Final: el embudo" width="32%">
  <img src="../../src/pics/final-piano.webp" alt="Final: el piano" title="Final: el piano" width="32%">
  <img src="../../src/pics/final-zigzag.webp" alt="Final: el zigzag" title="Final: el zigzag" width="32%">
</p>

## Lo que se quitó

También dice mucho del juego:

| | Por qué se fue |
|---|---|
| Planear sosteniendo el salto | Le quitaba chiste a los huecos. Quedó solo en la Doble hélice |
| Hielo | Unas veces lento, otras rápido, y no se entendía por qué |
| Plataformas giratorias | A esta velocidad solo había que girar al otro lado. De ahí salieron los hongos |
| Remolinos que te tragaban | Se parecían demasiado a los ventiladores del piso |
| Puertas giratorias | Lentas |
| Rebotes que aceleraban | Que chocar te ayude confunde |
