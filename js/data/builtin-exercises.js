// Vježbe iz koda. Kad stigne pravi popis, dodaje se ovdje (isti naziv = spoji se s korisnikovom vježbom).
export const BUILTIN_EXERCISES = [
  {
    id: 'bench-press',
    name: 'Bench Press',
    category: 'push',
    animation: 'benchPress',
    instructions: 'Lezi na klupu, lopatice stisni i spusti. Šipku spuštaj kontrolirano do donjeg dijela prsa, laktovi pod ~45°, zatim je potisni ravno gore.',
    mistakes: ['Laktovi rašireni na 90° – opterećuje ramena', 'Odbijanje šipke od prsa'],
  },
  {
    id: 'pull-up',
    name: 'Zgib',
    category: 'pull',
    animation: 'pullUp',
    instructions: 'Uhvati šipku malo šire od ramena. Povuci se gore dok brada ne prijeđe šipku, vodi laktovima prema dolje, pa se polako spusti do potpuno ispruženih ruku.',
    mistakes: ['Ljuljanje i zamah nogama', 'Pola ponavljanja – ne spuštaš se do kraja'],
  },
  {
    id: 'squat',
    name: 'Čučanj',
    category: 'legs',
    animation: 'squat',
    instructions: 'Šipka na gornjem dijelu leđa, stopala u širini ramena. Kukove šalji natrag i dolje dok bedra ne budu barem paralelno s podom, leđa ravna, pa se odgurni kroz pete.',
    mistakes: ['Koljena padaju prema unutra', 'Pete se odižu od poda'],
  },
];
