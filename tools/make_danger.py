# Builds docs/data/danger.json: hand-checked danger levels for ImageNet animal classes.
import json
FA = {
 "snake": {"en": "Keep still and calm, remove rings/watch, keep the bitten limb still at heart level. Do NOT cut, suck, use a tourniquet or ice. Go to hospital now (call 15 or 112).",
           "fr": "Restez calme et immobile, retirez bagues/montre, gardez le membre immobile au niveau du cœur. Ne PAS inciser, aspirer, garrotter ni mettre de glace. Allez à l'hôpital tout de suite (15 ou 112)."},
 "scorpion": {"en": "Go to the nearest health centre immediately, especially for children. Keep the person calm and still. Do NOT cut, suck or use a tourniquet. Morocco poison centre: 0801 000 180.",
              "fr": "Allez immédiatement au centre de santé le plus proche, surtout pour un enfant. Gardez la personne calme. Ne PAS inciser, aspirer ni garrotter. Centre antipoison du Maroc : 0801 000 180."},
 "bite": {"en": "Wash the wound with soap and water for 15 minutes, then see a doctor the same day (rabies and infection risk).",
          "fr": "Lavez la plaie à l'eau et au savon pendant 15 minutes, puis voyez un médecin le jour même (risque de rage et d'infection)."},
 "big": {"en": "Do not approach, feed or run. Back away slowly, keep a large distance, follow local guides.",
         "fr": "Ne pas approcher, nourrir ni courir. Reculez lentement, gardez une grande distance, suivez les guides locaux."},
 "sea": {"en": "Leave the water calmly. For stings: rinse with sea water (not fresh water), remove tentacles with tweezers, see a lifeguard or doctor.",
         "fr": "Sortez de l'eau calmement. En cas de piqûre : rincez à l'eau de mer (pas d'eau douce), retirez les filaments avec une pince, voyez un sauveteur ou un médecin."},
 "spine": {"en": "Put the wound in hot water (as hot as bearable, about 45 C) for 30 to 90 minutes and see a doctor.",
           "fr": "Plongez la plaie dans de l'eau chaude (supportable, environ 45 C) 30 a 90 minutes et consultez un médecin."},
 "sting": {"en": "Remove the sting by scraping, cool the area. If face swelling or breathing trouble: call 15 or 112 immediately (allergy).",
           "fr": "Retirez le dard en grattant, refroidissez la zone. Si gonflement du visage ou difficulté à respirer : appelez le 15 ou 112 (allergie)."},
 "tick": {"en": "Remove with fine tweezers close to the skin, pull straight out, disinfect. See a doctor if fever or a red ring appears.",
          "fr": "Retirez avec une pince fine au ras de la peau, tirez droit, désinfectez. Consultez si fièvre ou rougeur en anneau."},
}
D = lambda en, fr, fa=None: {"en": en, "fr": fr, "aid": fa}
L = {}
def add(ids, level, en, fr, fa=None):
    for i in ids: L[i] = {"level": level, "why": {"en": en, "fr": fr}, "aid": fa}
add([2,3], "danger", "Large shark. Attacks on people are rare but can be fatal.", "Grand requin. Les attaques sont rares mais peuvent etre mortelles.", "sea")
add([4], "caution", "Hammerhead shark. Rarely bites people, but keep away.", "Requin-marteau. Mord rarement l'homme, gardez vos distances.", "sea")
add([5], "caution", "Electric ray: can give a strong electric shock if touched.", "Torpille : peut donner un fort choc electrique si on la touche.", "sea")
add([6], "caution", "Stingray: venomous tail spine, painful wound if stepped on. Shuffle your feet in shallow water.", "Raie pastenague : dard venimeux, blessure douloureuse si on marche dessus. Trainez les pieds dans l'eau peu profonde.", "spine")
add([25], "caution", "Fire salamander: toxic skin sécrétion. Do not touch eyes or mouth after handling.", "Salamandre : secretion de peau toxique. Ne pas toucher yeux ou bouche apres contact.")
add([45], "caution", "Gila monster: venomous bite, very painful. Do not handle.", "Monstre de Gila : morsure venimeuse tres douloureuse. Ne pas manipuler.", "bite")
add([48], "danger", "Komodo dragon: powerful bite, can kill people. Only visit with rangers.", "Dragon de Komodo : morsure puissante, peut tuer. Visite seulement avec des gardes.", "big")
add([49,50], "danger", "Crocodilian: powerful, fast ambush predator near water.", "Crocodilien : predateur puissant et rapide pres de l'eau.", "big")
add([52,53,54,55,56,57,58,59,60], "caution", "Usually non-venomous, but snakes are hard to identify from a photo. Treat every snake as possibly venomous.", "Generalement non venimeux, mais un serpent est difficile a identifier en photo. Considerez tout serpent comme peut-etre venimeux.", "snake")
add([61,62], "caution", "Large constrictor: not venomous but can bite and squeeze. Big pythons can be dangerous.", "Grand constricteur : non venimeux mais peut mordre et serrer. Les grands pythons peuvent etre dangereux.", "bite")
add([63,64,65,67,68], "danger", "Venomous snake. A bite is a medical emergency.", "Serpent venimeux. Une morsure est une urgence medicale.", "snake")
add([66], "danger", "Horned viper (Cerastes): venomous, lives in Moroccan and Saharan déserts, hides in sand. A bite is a medical emergency.", "Vipere a cornes (Cerastes) : venimeuse, vit dans les deserts du Maroc et du Sahara, se cache dans le sable. Une morsure est une urgence medicale.", "snake")
add([71], "danger", "Scorpion. Morocco has some of the world's most dangerous species (e.g. Androctonus). Stings can kill children.", "Scorpion. Le Maroc a certaines des especes les plus dangereuses au monde (ex. Androctonus). Une piqure peut tuer un enfant.", "scorpion")
add([75], "danger", "Black widow (Latrodectus): venomous bite causing severe pain and cramps. Rarely fatal for adults.", "Veuve noire (Latrodectus) : morsure venimeuse, douleurs et crampes fortes. Rarement mortelle chez l'adulte.", "bite")
add([72,73,74,77], "low", "Spider bite is possible but usually harmless to people.", "Morsure possible mais generalement sans danger pour l'homme.")
add([76], "caution", "Tarantula: painful bite and irritating hairs, rarely serious.", "Mygale : morsure douloureuse et poils irritants, rarement grave.", "bite")
add([78], "caution", "Tick: can transmit diseases.", "Tique : peut transmettre des maladies.", "tick")
add([79], "caution", "Centipede: painful venomous bite, rarely dangerous for adults.", "Scolopendre : morsure venimeuse douloureuse, rarement grave chez l'adulte.", "bite")
add([107], "caution", "Jellyfish: stings can be painful, some species are dangerous.", "Meduse : piqures douloureuses, certaines especes sont dangereuses.", "sea")
add([108], "low", "Sea anemone: mild sting for some species.", "Anemone de mer : legere piqure pour certaines especes.", "sea")
add([101,385,386], "danger", "Éléphant: huge and can charge. Keep a large distance.", "Elephant : enorme, peut charger. Gardez une grande distance.", "big")
add([148], "caution", "Orca: wild attacks on people are almost unknown, but it is a top predator.", "Orque : attaques sauvages sur l'homme quasi inconnues, mais c'est un superpredateur.")
add(range(151,269), "caution", "Dog. Pets are usually friendly, but avoid stray dogs: rabies exists in Morocco and many countries.", "Chien. Souvent amical, mais evitez les chiens errants : la rage existe au Maroc et dans de nombreux pays.", "bite")
add([269,270,271,274,275], "caution", "Wild canid: avoid, can bite and carry rabies.", "Canide sauvage : evitez, peut mordre et transmettre la rage.", "bite")
add([272,273,277,278,279,280], "low", "Shy wild animal, rarely aggressive. Do not touch (rabies).", "Animal sauvage timide, rarement agressif. Ne pas toucher (rage).", "bite")
add([276], "caution", "Hyena: strong bite, avoid at night in the wild.", "Hyene : morsure puissante, evitez la nuit en milieu sauvage.", "big")
add([281,282,283,284,285], "low", "Cat: harmless, but bites and scratches can get infected. Stray cats can carry rabies.", "Chat : inoffensif, mais morsures et griffures peuvent s'infecter. Les chats errants peuvent avoir la rage.", "bite")
add([286,288,290,291,292], "danger", "Big cat: can kill people. Never approach.", "Grand felin : peut tuer. Ne jamais approcher.", "big")
add([287,289,293], "caution", "Wild cat: rarely attacks people, but never approach.", "Felin sauvage : attaque rarement l'homme, ne jamais approcher.", "big")
add([294,296,297], "danger", "Bear: can be very dangerous, especially with cubs or food.", "Ours : peut etre tres dangereux, surtout avec des petits ou de la nourriture.", "big")
add([295], "caution", "Black bear: usually shy, but dangerous if fed or surprised.", "Ours noir : souvent timide, mais dangereux s'il est nourri ou surpris.", "big")
add([309], "caution", "Bee: painful sting; dangerous for allergic people or many stings.", "Abeille : piqure douloureuse ; dangereuse si allergie ou piqures multiples.", "sting")
add([310], "low", "Ant: some species bite or sting, usually mild.", "Fourmi : certaines mordent ou piquent, en general sans gravite.")
add([328], "caution", "Sea urchin: spines break in the skin if stepped on. Wear water shoes.", "Oursin : les piquants cassent dans la peau. Portez des chaussures d'eau.", "spine")
add([334], "low", "Porcupine: quills hurt if you touch it, not aggressive.", "Porc-epic : les piquants blessent si on le touche, pas agressif.")
add([341,343], "caution", "Pig/warthog: can charge with tusks when cornered.", "Porc/phacochere : peut charger avec ses defenses s'il est accule.", "big")
add([342], "caution", "Wild boar: found in Moroccan forests. Dangerous if cornered or with young.", "Sanglier : present dans les forets du Maroc. Dangereux s'il est accule ou avec ses petits.", "big")
add([344], "danger", "Hippo: one of Africa's most dangerous animals, very aggressive near water.", "Hippopotame : l'un des animaux les plus dangereux d'Afrique, tres agressif pres de l'eau.", "big")
add([345,346,347], "caution", "Large bovine: can charge if threatened.", "Grand bovin : peut charger s'il se sent menace.", "big")
add([366,367,372], "caution", "Great ape/baboon: very strong, can bite. Do not feed or approach.", "Grand singe/babouin : tres fort, peut mordre. Ne pas nourrir ni approcher.", "bite")
add([373], "caution", "Macaque: in Morocco the Barbary macaque (Ifrane, Azrou) can bite or grab food. Do not feed it. Endangered species.", "Macaque : au Maroc, le magot (Ifrane, Azrou) peut mordre ou arracher la nourriture. Ne pas le nourrir. Espece en danger.", "bite")
add([361], "low", "Skunk: sprays a smelly liquid, can carry rabies.", "Mouffette : projette un liquide malodorant, peut avoir la rage.")
add([390], "low", "Eel: moray eels can bite if disturbed.", "Anguille : les murenes peuvent mordre si on les derange.", "bite")
add([396], "caution", "Lionfish: venomous spines, very painful sting.", "Poisson-lion : epines venimeuses, piqure tres douloureuse.", "spine")
add([397], "caution", "Pufferfish: deadly poison (tetrodotoxin) if eaten. Do not eat unless prepared by licensed chefs.", "Poisson-globe : poison mortel (tetrodotoxine) s'il est mange. Ne pas consommer.", None)
out = {"reviewed": "2026-11-27", "firstAid": FA, "classes": {str(k): v for k, v in L.items()}}
json.dump(out, open("docs/data/danger.json", "w"), ensure_ascii=False, indent=0)
print(len(L), "classes")
