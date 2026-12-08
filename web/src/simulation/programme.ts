// Généré une fois depuis data/programmes_itt.json (programme officiel ITT) pour la simulation.
// Ne pas modifier à la main : relancer l'extraction si le programme change.

export type ProgrammeBrut = {
  semestre: number;
  specialite: string;
  ues: {
    code: string;
    categorie: string;
    credits: number;
    valide_a: number;
    ecs: { code: string; intitule: string; note_minimale: number; composantes: { type: string; poids: number }[] }[];
  }[];
};

export const PROGRAMMES: ProgrammeBrut[] = [
 {
  "semestre": 1,
  "specialite": "TC",
  "ues": [
   {
    "code": "IT11",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT111",
      "intitule": "Analyse 1",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT112",
      "intitule": "Algèbre 1",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT12",
    "categorie": "FONDAMENTALE",
    "credits": 7,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT121",
      "intitule": "Optique",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT122",
      "intitule": "Électromagnétisme et électrostatique",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT123",
      "intitule": "Électrocinétique et circuits électriques",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT13",
    "categorie": "FONDAMENTALE",
    "credits": 7,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT131",
      "intitule": "Algorithmique et structures de données",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT132",
      "intitule": "Programmation (langage C)",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT14",
    "categorie": "FONDAMENTALE",
    "credits": 7,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT141",
      "intitule": "Concepts fondamentaux des réseaux informatiques",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT142",
      "intitule": "Architecture des ordinateurs et systèmes d'exploitation",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT15",
    "categorie": "TRANSVERSALE",
    "credits": 4,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT151",
      "intitule": "Anglais / Français général 1",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT152",
      "intitule": "Sport",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     },
     {
      "code": "IT153",
      "intitule": "Éducation civique",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 2,
  "specialite": "TC",
  "ues": [
   {
    "code": "IT21",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT211",
      "intitule": "Analyse 2",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT212",
      "intitule": "Algèbre 2",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT22",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT221",
      "intitule": "Électronique de base",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT222",
      "intitule": "Électronique des fonctions",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT23",
    "categorie": "FONDAMENTALE",
    "credits": 7,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT231",
      "intitule": "Technologies et applications Web",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT232",
      "intitule": "Concepts des réseaux télécoms",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT233",
      "intitule": "Concepts fondamentaux en TAV",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT24",
    "categorie": "FONDAMENTALE",
    "credits": 3,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT240",
      "intitule": "Visite d'entreprise",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   },
   {
    "code": "IT25",
    "categorie": "OPTIONNELLE",
    "credits": 4,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT251",
      "intitule": "Circuits logiques et algèbre de Boole",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT252",
      "intitule": "Électrotechnique",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT26",
    "categorie": "TRANSVERSALE",
    "credits": 3,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT261",
      "intitule": "Anglais / Français général 2",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT262",
      "intitule": "Techniques d'expression",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT27",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT271",
      "intitule": "Sport",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     },
     {
      "code": "IT272",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 3,
  "specialite": "TC",
  "ues": [
   {
    "code": "IT31",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT311",
      "intitule": "Traitement du signal",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT312",
      "intitule": "Antennes et propagation",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT32",
    "categorie": "FONDAMENTALE",
    "credits": 7,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT321",
      "intitule": "Microcontrôleur",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT322",
      "intitule": "Électronique de puissance",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT323",
      "intitule": "Énergie et protection des réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT33",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT331",
      "intitule": "Systèmes d'information et bases de données",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT332",
      "intitule": "Programmation orientée objet",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT34",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT341",
      "intitule": "Probabilités et statistiques",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT342",
      "intitule": "Théorie des graphes et recherche opérationnelle",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT35",
    "categorie": "TRANSVERSALE",
    "credits": 4,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT351",
      "intitule": "Techniques de recherche documentaire",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT352",
      "intitule": "Anglais / Français technique",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT353",
      "intitule": "Introduction à la comptabilité",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT36",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT361",
      "intitule": "Sport",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     },
     {
      "code": "IT362",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 4,
  "specialite": "IR",
  "ues": [
   {
    "code": "IT41",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT411",
      "intitule": "Asservissement et régulation",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT412",
      "intitule": "Électronique des télécommunications",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT42",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT421",
      "intitule": "Techniques de commutation",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT422",
      "intitule": "Signalisation et réseaux intelligents",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT43",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT431",
      "intitule": "Protocoles d'applications",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT432",
      "intitule": "Techniques et supports de transmission (FH, FO, satellite)",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT44",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT441",
      "intitule": "Protocoles des réseaux informatiques",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT442",
      "intitule": "Bases de la sécurité des réseaux et systèmes",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT45",
    "categorie": "OPTIONNELLE",
    "credits": 5,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT451",
      "intitule": "Organisation des télécoms et TIC",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT452",
      "intitule": "Anglais / Français professionnel",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT453",
      "intitule": "Management",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT46",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT461",
      "intitule": "Sport",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     },
     {
      "code": "IT462",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   },
   {
    "code": "IT47",
    "categorie": "FONDAMENTALE",
    "credits": 3,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT470",
      "intitule": "Stage en entreprise",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 4,
  "specialite": "RC",
  "ues": [
   {
    "code": "IT41",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT411",
      "intitule": "Asservissement et régulation",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT412",
      "intitule": "Électronique des télécommunications",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT42",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT421",
      "intitule": "Techniques de commutation",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT422",
      "intitule": "Signalisation et réseaux intelligents",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT43",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT431",
      "intitule": "Architecture et fonctions des réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT432",
      "intitule": "Techniques et supports de transmission (FH, FO, satellite)",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT44",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT441",
      "intitule": "Protocoles des réseaux informatiques",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT442",
      "intitule": "Bases de la sécurité des réseaux et systèmes",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT45",
    "categorie": "OPTIONNELLE",
    "credits": 5,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT451",
      "intitule": "Organisation des télécoms et TIC",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT452",
      "intitule": "Anglais / Français professionnel",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT453",
      "intitule": "Management",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT46",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT461",
      "intitule": "Sport",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     },
     {
      "code": "IT462",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   },
   {
    "code": "IT47",
    "categorie": "FONDAMENTALE",
    "credits": 3,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT470",
      "intitule": "Stage professionnel",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 4,
  "specialite": "RT",
  "ues": [
   {
    "code": "IT41",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT411",
      "intitule": "Asservissement et régulation",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT412",
      "intitule": "Électronique des télécommunications",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT42",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT421",
      "intitule": "Techniques de commutation",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT422",
      "intitule": "Signalisation et réseaux intelligents",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT43",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT431",
      "intitule": "Architecture et fonctions des réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT432",
      "intitule": "Techniques et supports de transmission (FH, FO, satellite)",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT44",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT441",
      "intitule": "Protocoles des réseaux informatiques",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT442",
      "intitule": "Bases de la sécurité des réseaux et systèmes",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT45",
    "categorie": "OPTIONNELLE",
    "credits": 5,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT451",
      "intitule": "Organisation des télécoms et TIC",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT452",
      "intitule": "Anglais / Français professionnel",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT453",
      "intitule": "Management",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT46",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT461",
      "intitule": "Sport",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     },
     {
      "code": "IT462",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   },
   {
    "code": "IT47",
    "categorie": "FONDAMENTALE",
    "credits": 3,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT470",
      "intitule": "Stage professionnel",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 5,
  "specialite": "IR",
  "ues": [
   {
    "code": "IT51",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT511",
      "intitule": "Sécurité avancée des réseaux et systèmes",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT512",
      "intitule": "Administration des systèmes et réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT52",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT521",
      "intitule": "Programmation et applications réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT522",
      "intitule": "Applications client-serveur",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT523",
      "intitule": "Bases de données avancées et analyse des données",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT53",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT531",
      "intitule": "Systèmes embarqués temps réel",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT532",
      "intitule": "Développement de services et applications mobiles",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT54",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT541",
      "intitule": "Interaction homme-machine (IHM)",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT542",
      "intitule": "Cloud computing",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT55",
    "categorie": "TRANSVERSALE",
    "credits": 5,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT551",
      "intitule": "Anglais / Français professionnel et de spécialité",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT552",
      "intitule": "Gestion des projets télécoms et TIC",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT553",
      "intitule": "Réglementation et régulation des télécoms et TIC",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT56",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT561",
      "intitule": "Sport",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     },
     {
      "code": "IT562",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 5,
  "specialite": "RC",
  "ues": [
   {
    "code": "IT51",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT511",
      "intitule": "Réseaux mobiles : principes et normes",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT512",
      "intitule": "Développement de services et applications mobiles",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT52",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT521",
      "intitule": "Système d'information géographique et cartographie",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT522",
      "intitule": "Programmation et applications réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT53",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT531",
      "intitule": "Systèmes de radiocommunications privées",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT532",
      "intitule": "Optimisation et planification des réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT54",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT541",
      "intitule": "Évolution des réseaux et des services",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT542",
      "intitule": "Dimensionnement et optimisation des réseaux radiomobiles",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT55",
    "categorie": "TRANSVERSALE",
    "credits": 5,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT551",
      "intitule": "Anglais / Français professionnel et de spécialité",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT552",
      "intitule": "Gestion des projets télécoms et TIC",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT553",
      "intitule": "Réglementation et régulation des télécoms et TIC",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT56",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT561",
      "intitule": "Sport",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     },
     {
      "code": "IT562",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 5,
  "specialite": "RT",
  "ues": [
   {
    "code": "IT51",
    "categorie": "FONDAMENTALE",
    "credits": 8,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT511",
      "intitule": "Technologies large bande",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT512",
      "intitule": "Évolution des réseaux et services",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT513",
      "intitule": "Optimisation et planification des réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT52",
    "categorie": "FONDAMENTALE",
    "credits": 7,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT521",
      "intitule": "Étude et ingénierie des réseaux d'accès",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT522",
      "intitule": "Communications par satellite",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT53",
    "categorie": "FONDAMENTALE",
    "credits": 8,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT531",
      "intitule": "PABX et réseaux PABX",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT532",
      "intitule": "Techniques avancées de multiplexage",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT533",
      "intitule": "Étude et exploitation des systèmes de commutation (Alcatel, Ericsson)",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT54",
    "categorie": "TRANSVERSALE",
    "credits": 5,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT541",
      "intitule": "Anglais / Français professionnel et de spécialité",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT542",
      "intitule": "Gestion des projets télécoms et TIC",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT543",
      "intitule": "Réglementation et régulation des télécoms et TIC",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT55",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT551",
      "intitule": "Sport",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     },
     {
      "code": "IT552",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 6,
  "specialite": "IR",
  "ues": [
   {
    "code": "IT61",
    "categorie": "FONDAMENTALE",
    "credits": 15,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT611",
      "intitule": "Routage et interconnexion des réseaux et services",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT612",
      "intitule": "Génie logiciel",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT62",
    "categorie": "FONDAMENTALE",
    "credits": 8,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT621",
      "intitule": "Qualité de service et performance des réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT622",
      "intitule": "Techniques de recherche d'emploi et de stage",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT63",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT631",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   },
   {
    "code": "IT64",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT641",
      "intitule": "Insertion professionnelle (stage projet, PFE)",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 6,
  "specialite": "RC",
  "ues": [
   {
    "code": "IT61",
    "categorie": "FONDAMENTALE",
    "credits": 9,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT611",
      "intitule": "Routage et interconnexion des réseaux et services",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT612",
      "intitule": "Réseaux mobiles par satellite",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT62",
    "categorie": "FONDAMENTALE",
    "credits": 8,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT621",
      "intitule": "Exploitation et maintenance des réseaux radio",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT622",
      "intitule": "Conception et commissioning des sites radio",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT63",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT631",
      "intitule": "Qualité de service et performance des réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT632",
      "intitule": "Techniques de recherche d'emploi et de stage",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT64",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT641",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   },
   {
    "code": "IT65",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT651",
      "intitule": "Insertion professionnelle (stage projet)",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 },
 {
  "semestre": 6,
  "specialite": "RT",
  "ues": [
   {
    "code": "IT61",
    "categorie": "FONDAMENTALE",
    "credits": 9,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT611",
      "intitule": "Routage et interconnexion des réseaux et services",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT612",
      "intitule": "Communications par fibres optiques",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT62",
    "categorie": "FONDAMENTALE",
    "credits": 8,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT621",
      "intitule": "Exploitation et maintenance des systèmes de télécoms",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT622",
      "intitule": "Génie civil dans les réseaux de télécoms",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 20
       },
       {
        "type": "TP",
        "poids": 20
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT63",
    "categorie": "FONDAMENTALE",
    "credits": 6,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT631",
      "intitule": "Qualité de service et performance des réseaux",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     },
     {
      "code": "IT632",
      "intitule": "Techniques de recherche d'emploi et de stage",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "CC",
        "poids": 40
       },
       {
        "type": "SN",
        "poids": 60
       }
      ]
     }
    ]
   },
   {
    "code": "IT64",
    "categorie": "TRANSVERSALE",
    "credits": 2,
    "valide_a": 10,
    "ecs": [
     {
      "code": "IT641",
      "intitule": "Discipline",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   },
   {
    "code": "IT65",
    "categorie": "FONDAMENTALE",
    "credits": 5,
    "valide_a": 12,
    "ecs": [
     {
      "code": "IT651",
      "intitule": "Insertion professionnelle (stage projet, PFE)",
      "note_minimale": 10,
      "composantes": [
       {
        "type": "NOTE",
        "poids": 100
       }
      ]
     }
    ]
   }
  ]
 }
];
