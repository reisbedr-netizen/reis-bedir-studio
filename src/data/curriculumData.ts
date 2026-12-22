import type { DialogueScenario, VocabCard } from '../types/portal';

export interface CurriculumTopic {
  id: string;
  course: 'Bilişim Teknolojileri ve Yazılım' | 'Yapay Zeka Uygulamaları';
  unit: string;
  title: string;
  summary: string;
  objectives: string[];
  sampleCode?: string;
}

export const CURRICULUM_TOPICS: CurriculumTopic[] = [
  {
    id: 'bt-1',
    course: 'Bilişim Teknolojileri ve Yazılım',
    unit: '1. Ünite · Problem Çözme ve Algoritma',
    title: 'Algoritma Tasarımı, Akış Şemaları ve Değişkenler',
    summary:
      'Bir problemi küçük adımlara bölerek çözüm üreten sonlu adım dizilerine algoritma denir. Akış şemalarında elips başlangıç/bitiş, paralelkenar girdi/çıktı, dikdörtgen işlem, eşkenar dörtgen ise karar yapısını temsil eder.',
    objectives: [
      'Günlük hayat problemlerini sözde kod (pseudocode) ile ifade etmek',
      'Koşullu ifadeler (if-else) ve döngü (for/while) mantığını kurmak',
      'Sabit, değişken ve veri tiplerini (int, float, string, bool) ayırt etmek',
    ],
    sampleCode: `# Örnek: Sınav ortalaması hesaplama\nnot1 = int(input("1. Sınav: "))\nnot2 = int(input("2. Sınav: "))\nort = (not1 + not2) / 2\nif ort >= 50:\n    print("Başarılı:", ort)\nelse:\n    print("Tekrar çalışmalısın:", ort)`,
  },
  {
    id: 'bt-2',
    course: 'Bilişim Teknolojileri ve Yazılım',
    unit: '2. Ünite · Python ve Veri Yapıları',
    title: 'Listeler, Fonksiyonlar ve Modüler Programlama',
    summary:
      'Fonksiyonlar tekrar eden kod bloklarını tek bir isim altında toplayarak okunabilirliği artırır. Listeler (array/list) ise birden fazla veriyi sıralı ve indekslenebilir biçimde saklar.',
    objectives: [
      'Parametre alan ve değer döndüren (return) fonksiyonlar yazmak',
      'Liste indeksleme, ekleme (append) ve döngü ile tarama yapmak',
      'Hata ayıklama (debugging) ve mantıksal hataları tespit etmek',
    ],
    sampleCode: `def en_yuksek_puan(puanlar):\n    en_buyuk = puanlar[0]\n    for p in puanlar:\n        if p > en_buyuk:\n            en_buyuk = p\n    return en_buyuk\n\nprint(en_yuksek_puan([72, 88, 95, 64]))`,
  },
  {
    id: 'bt-3',
    course: 'Bilişim Teknolojileri ve Yazılım',
    unit: '3. Ünite · Siber Güvenlik ve Dijital Etik',
    title: 'Veri Gizliliği, Güçlü Parolalar ve Telif Hakları',
    summary:
      'Kişisel verilerin korunması, iki faktörlü kimlik doğrulama (2FA), oltalama (phishing) saldırılarından korunma ve açık kaynak/Creative Commons lisanslarının doğru kullanımı dijital vatandaşlığın temelidir.',
    objectives: [
      'Oltalama ve sosyal mühendislik tehditlerini tanımak',
      'Şifreleme ve hash kavramları arasındaki farkı açıklamak',
      'Dijital ayak izi ve KVKK ilkelerini uygulamak',
    ],
  },
  {
    id: 'yz-1',
    course: 'Yapay Zeka Uygulamaları',
    unit: '1. Ünite · Yapay Zeka Temelleri',
    title: 'Kural Tabanlı Sistemlerden Makine Öğrenmesine Geçiş',
    summary:
      'Geleneksel programlamada kuralları insan yazar; makine öğrenmesinde ise sistem veri ve çıktılardan örüntü öğrenir. Gözetimli (Supervised), Gözetimsiz (Unsupervised) ve Pekiştirmeli (Reinforcement) öğrenme temel yaklaşımlardır.',
    objectives: [
      'Yapay zeka, makine öğrenmesi ve derin öğrenme hiyerarşisini kavramak',
      'Eğitim (train) ve test (test) veri seti ayrımının nedenini açıklamak',
      'Sınıflandırma (classification) ve regresyon problemlerini ayırt etmek',
    ],
  },
  {
    id: 'yz-2',
    course: 'Yapay Zeka Uygulamaları',
    unit: '2. Ünite · Görüntü İşleme ve Doğal Dil İşleme',
    title: 'Bilgisayarlı Görü, Büyük Dil Modelleri ve Veri Ön İşleme',
    summary:
      'Bilgisayarlı görü piksel matrisleri üzerinden nesne tanıma ve sınıflandırma yapar. Doğal dil işleme (NLP) ise metinleri tokenlara ayırarak duygu analizi, özetleme ve çeviri gibi görevleri gerçekleştirir.',
    objectives: [
      'Etiketli veri kalitesinin model başarısına (overfitting/underfitting) etkisini analiz etmek',
      'Yapay sinir ağlarında katman, ağırlık ve aktivasyon fonksiyonu kavramlarını tanımak',
      'Prompt mühendisliği ve üretken yapay zekanın sınırlılıklarını (halüsinasyon) bilmek',
    ],
  },
  {
    id: 'yz-3',
    course: 'Yapay Zeka Uygulamaları',
    unit: '3. Ünite · Yapay Zeka Etiği ve Sosyal Etki',
    title: 'Algoritmik Önyargı, Şeffaflık ve Sürdürülebilirlik',
    summary:
      'Eğitim verisindeki dengesizlikler algoritmik önyargıya (bias) yol açar. Yapay zekanın sağlık, eğitim, tarım ve geri dönüşüm gibi sosyal fayda alanlarında sorumlu kullanımı büyük önem taşır.',
    objectives: [
      'Veri yanlılığını azaltmak için dengeli veri seti oluşturmak',
      'Deepfake ve dezenformasyona karşı doğrulama yöntemleri geliştirmek',
      'Yapay zeka projelerinde insan denetimi ve hesap verebilirliği savunmak',
    ],
  },
];

export const ENGLISH_VOCAB_CARDS: VocabCard[] = [
  {
    id: 'v-1',
    word: 'Algorithm',
    pronunciation: '/ˈæl.ɡə.rɪ.ðəm/',
    partOfSpeech: 'noun',
    turkish: 'Algoritma, çözüm adımları',
    category: 'Technology & AI',
    exampleEn: 'Our team designed an efficient sorting algorithm for the competition.',
    exampleTr: 'Ekibimiz yarışma için verimli bir sıralama algoritması tasarladı.',
  },
  {
    id: 'v-2',
    word: 'Artificial Intelligence',
    pronunciation: '/ˌɑːr.tɪˈfɪʃ.əl ɪnˈtel.ɪ.dʒəns/',
    partOfSpeech: 'noun phrase',
    turkish: 'Yapay zeka',
    category: 'Technology & AI',
    exampleEn: 'Artificial intelligence can detect plastic waste on a conveyor belt.',
    exampleTr: 'Yapay zeka, taşıyıcı bant üzerindeki plastik atıkları tespit edebilir.',
  },
  {
    id: 'v-3',
    word: 'Prototype',
    pronunciation: '/ˈproʊ.tə.taɪp/',
    partOfSpeech: 'noun',
    turkish: 'İlk örnek, prototip',
    category: 'Technology & AI',
    exampleEn: 'We built a working prototype using sensors and a microcontroller.',
    exampleTr: 'Sensörler ve bir mikrodenetleyici kullanarak çalışan bir prototip yaptık.',
  },
  {
    id: 'v-4',
    word: 'Sustainability',
    pronunciation: '/səˌsteɪ.nəˈbɪl.ə.ti/',
    partOfSpeech: 'noun',
    turkish: 'Sürdürülebilirlik',
    category: 'Recycling & Eco',
    exampleEn: 'School recycling clubs promote environmental sustainability.',
    exampleTr: 'Okul geri dönüşüm kulüpleri çevresel sürdürülebilirliği teşvik eder.',
  },
  {
    id: 'v-5',
    word: 'Electronic Waste (E-Waste)',
    pronunciation: '/ɪˌlekˈtrɒn.ɪk weɪst/',
    partOfSpeech: 'noun phrase',
    turkish: 'Elektronik atık',
    category: 'Recycling & Eco',
    exampleEn: 'Old batteries and broken keyboards should go to e-waste bins.',
    exampleTr: 'Eski piller ve bozuk klavyeler elektronik atık kutularına atılmalıdır.',
  },
  {
    id: 'v-6',
    word: 'Biodegradable',
    pronunciation: '/ˌbaɪ.oʊ.dɪˈɡreɪ.də.bəl/',
    partOfSpeech: 'adjective',
    turkish: 'Doğada çözünebilir',
    category: 'Recycling & Eco',
    exampleEn: 'Switching to biodegradable packaging reduces ocean pollution.',
    exampleTr: 'Doğada çözünebilir ambalajlara geçmek okyanus kirliliğini azaltır.',
  },
  {
    id: 'v-7',
    word: 'Debug',
    pronunciation: '/ˌdiːˈbʌɡ/',
    partOfSpeech: 'verb',
    turkish: 'Hata ayıklamak',
    category: 'School & Coding',
    exampleEn: 'Let us debug the collision logic in your Python game together.',
    exampleTr: 'Python oyunundaki çarpışma mantığının hatalarını birlikte ayıklayalım.',
  },
  {
    id: 'v-8',
    word: 'Collaborate',
    pronunciation: '/kəˈlæb.ə.reɪt/',
    partOfSpeech: 'verb',
    turkish: 'İş birliği yapmak',
    category: 'School & Coding',
    exampleEn: 'Students collaborate across grades to prepare their science fair poster.',
    exampleTr: 'Öğrenciler bilim fuarı posterlerini hazırlamak için sınıflar arası iş birliği yapar.',
  },
  {
    id: 'v-9',
    word: 'Evaluate',
    pronunciation: '/ɪˈvæl.ju.eɪt/',
    partOfSpeech: 'verb',
    turkish: 'Değerlendirmek',
    category: 'YDT Academic',
    exampleEn: 'Researchers evaluate the accuracy of the model before deployment.',
    exampleTr: 'Araştırmacılar modeli yayınlamadan önce doğruluğunu değerlendirir.',
  },
  {
    id: 'v-10',
    word: 'Conserve',
    pronunciation: '/kənˈsɜːrv/',
    partOfSpeech: 'verb',
    turkish: 'Korumak, tasarruf etmek',
    category: 'Recycling & Eco',
    exampleEn: 'Recycling one ton of paper helps conserve thousands of liters of water.',
    exampleTr: 'Bir ton kağıdı geri dönüştürmek binlerce litre su tasarrufu sağlamaya yardımcı olur.',
  },
  {
    id: 'v-11',
    word: 'Implement',
    pronunciation: '/ˈɪm.plɪ.ment/',
    partOfSpeech: 'verb',
    turkish: 'Uygulamak, hayata geçirmek',
    category: 'YDT Academic',
    exampleEn: 'We plan to implement a zero-waste tracking system in our school.',
    exampleTr: 'Okulumuzda sıfır atık takip sistemini hayata geçirmeyi planlıyoruz.',
  },
  {
    id: 'v-12',
    word: 'Hypothesis',
    pronunciation: '/haɪˈpɒθ.ə.sɪs/',
    partOfSpeech: 'noun',
    turkish: 'Hipotez, varsayım',
    category: 'YDT Academic',
    exampleEn: 'Every scientific project starts with a testable hypothesis.',
    exampleTr: 'Her bilimsel proje test edilebilir bir hipotezle başlar.',
  },
];

export const ENGLISH_DIALOGUES: DialogueScenario[] = [
  {
    id: 'dlg-recycling',
    title: 'Smart School Recycling Station',
    theme: 'Recycling & Social Responsibility',
    level: 'B1 · Intermediate',
    lines: [
      {
        speaker: 'Elif',
        role: 'Project Lead',
        en: 'Hi Mert! Have you tested the camera sensor on our smart recycling bin yet?',
        tr: 'Merhaba Mert! Akıllı geri dönüşüm kutumuzdaki kamera sensörünü henüz test ettin mi?',
      },
      {
        speaker: 'Mert',
        role: 'AI Developer',
        en: 'Yes, I did! It recognizes plastic bottles and aluminum cans with ninety-two percent accuracy.',
        tr: 'Evet, ettim! Plastik şişeleri ve alüminyum kutuları yüzde doksan iki doğrulukla tanıyor.',
      },
      {
        speaker: 'Elif',
        role: 'Project Lead',
        en: 'That is awesome. What happens when someone puts electronic waste in the wrong compartment?',
        tr: 'Bu harika. Birisi elektronik atığı yanlış bölmeye koyduğunda ne oluyor?',
      },
      {
        speaker: 'Mert',
        role: 'AI Developer',
        en: 'A friendly voice prompt guides the student to the orange e-waste bin and logs the item on our dashboard.',
        tr: 'Dostça bir sesli uyarı öğrenciyi turuncu e-atık kutusuna yönlendiriyor ve öğeyi panelimize kaydediyor.',
      },
    ],
  },
  {
    id: 'dlg-game-lab',
    title: 'Peer Review in the Game Design Lab',
    theme: 'Coding & Game Development',
    level: 'A2–B1 · Pre-Intermediate',
    lines: [
      {
        speaker: 'Zeynep',
        role: 'Game Designer',
        en: 'Could you playtest my new Scratch game before I submit it to Mr. Bedir?',
        tr: 'Bedir Öğretmene göndermeden önce yeni Scratch oyunumu test edip oynar mısın?',
      },
      {
        speaker: 'Can',
        role: 'Classmate',
        en: 'Sure! I really like the pixel art background. However, the jump speed feels a bit too fast on level two.',
        tr: 'Elbette! Piksel sanat arka planını gerçekten beğendim. Ancak ikinci seviyede zıplama hızı biraz fazla hızlı hissettiriyor.',
      },
      {
        speaker: 'Zeynep',
        role: 'Game Designer',
        en: 'Good catch! I will adjust the gravity variable and add a scoreboard before uploading.',
        tr: 'Güzel tespit! Yüklemeden önce yerçekimi değişkenini ayarlayıp bir skor tablosu ekleyeceğim.',
      },
    ],
  },
  {
    id: 'dlg-teknofest',
    title: 'Preparing a TEKNOFEST Pitch in English',
    theme: 'Innovation & Presentation',
    level: 'B1–B2 · Upper-Intermediate',
    lines: [
      {
        speaker: 'Deniz',
        role: 'Hardware Lead',
        en: 'Let us practice our two-minute jury pitch. What is the main social impact of our project?',
        tr: 'İki dakikalık jüri sunumumuzu prova edelim. Projemizin temel sosyal etkisi nedir?',
      },
      {
        speaker: 'Selin',
        role: 'Presenter',
        en: 'Our system reduces school paper consumption by forty percent while helping visually impaired students access digital notes.',
        tr: 'Sistemimiz okul kağıt tüketimini yüzde kırk azaltırken görme engelli öğrencilerin dijital notlara erişmesine yardımcı oluyor.',
      },
    ],
  },
];
