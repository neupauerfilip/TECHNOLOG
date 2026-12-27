# Architektura

index.html načítá lokální knihovny a skripty v pevném pořadí. Sdílený globální stav omezuje izolaci modulů. app.js sestavuje české rozhraní. Data z cad.js procházejí validací geometrie. G obsahuje obvod a otvory v mm. Tvar mění nový import. Editor mění transformace instancí.

nesting.js navrhuje varianty. editor.js a constraints.js spravují pracovní skupinu. Rozložení určuje polohy pro operations.js. cycle.js přehrává akce nad historií pásu s kontrolami locating.js. forces.js samostatně sestavuje aktivní zatížení postupových stanic. calculations.js je předává do tabulek. report.js a exports.js zajišťují tisk a export.

projects.js serializuje data podle [formátu](PROJECT.md). Nová technologie potřebuje vlastní identifikátor a validaci vstupů. Sdílet lze obrys, materiál a zdroj. Přenos mezi technologiemi dosud není zapojen. Lokální role neposkytují ochranu před změnou dat.

Od verze 0.36 sestavuje workspace.js záložky a ovládání editorů. planning.js propojuje varianty, opakování a ochranu ručního cyklu. hardware.js řeší půdorysy, vlastnosti a časování. Průvodce i podrobný režim pracují nad stejným stavem.
