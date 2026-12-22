import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ExamResult,
  GroundingSource,
  StudyOutput,
  TeknofestAiOutput,
} from '../src/types/portal';

const PRIMARY_MODEL = 'gemini-helium';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildFallbackTeknofestProject(
  params: {
    idea: string;
    purpose: string;
    targetAudience: string;
    problem: string;
    technology: string;
    gradeLevel: string;
    targetInstitution: string;
  },
  sources: GroundingSource[],
): TeknofestAiOutput {
  const titleSeed = params.idea.trim().split(/[.!?\n]/)[0].slice(0, 72);
  const projectTitle = titleSeed.length >= 8 ? titleSeed : `${params.targetInstitution} Yenilikçi Proje Taslağı`;
  const techList = params.technology
    .split(/[,;/]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const finalTech =
    techList.length > 0 ? techList : ['Python / Yapay Zekâ', 'Web Arayüzü', 'Algoritma ve Veri'];
  const probText = params.problem.trim() || params.purpose.trim();

  return {
    projectTitle,
    recommendedCategories: [
      {
        competition: 'TEKNOFEST',
        category: 'Eğitim Teknolojileri / İnsanlık Yararına Teknoloji',
        level: params.gradeLevel || 'Lise',
        matchReason: `"${params.idea.slice(0, 90)}" fikri, gerçek kullanıcı problemini teknolojiyle çözdüğü için bu kategoride güçlü eşleşme sağlar.`,
      },
      {
        competition: 'TÜBİTAK 2204-A / 4006',
        category: 'Teknolojik Tasarım ve Yazılım / Bilişim',
        level: params.gradeLevel || 'Lise',
        matchReason: `Hedef kitle (${params.targetAudience}) odaklı ölçülebilir fayda ve prototip geliştirme kriterlerini karşılar.`,
      },
    ],
    originality: `Proje, ${params.targetAudience} grubunun yaşadığı "${probText}" sorununa ${finalTech.join(', ')} bileşenlerini birleştirerek yerel ve uygulanabilir bir çözüm getirir.`,
    problemStatement: probText,
    methodology: `1. İhtiyaç Analizi: ${params.targetAudience} ile ön görüşme ve mevcut sorunların ölçülmesi.\n2. Tasarım ve Prototip: ${finalTech.join(', ')} kullanılarak çalışan ilk sürümün geliştirilmesi.\n3. Test ve İyileştirme: Kurtalan / Siirt okul ortamında pilot uygulama, hata analizi ve performans ölçümü.`,
    techStack: finalTech,
    timeline: [
      {
        phase: '1. Hafta · Literatür ve Problem Analizi',
        duration: '2 Hafta',
        deliverable: 'Benzer çalışmaların karşılaştırma tablosu ve gereksinim dokümanı',
      },
      {
        phase: '2. Hafta · Prototip ve Kodlama',
        duration: '3 Hafta',
        deliverable: 'Çalışan yazılım/donanım prototipi ve temel test senaryoları',
      },
      {
        phase: '3. Hafta · Pilot Test ve Raporlama',
        duration: '2 Hafta',
        deliverable: 'Gerçek kullanıcı geri bildirimleri, veriler ve resmi ön değerlendirme raporu',
      },
    ],
    expectedImpact: `Amaçlanan "${params.purpose}" hedefi doğrultusunda ${params.targetAudience} için ölçülebilir zaman tasarrufu, erişilebilirlik ve sürdürülebilir teknolojik kazanım sağlanacaktır.`,
    reportTemplate: [
      {
        sectionTitle: '1. Proje Özeti',
        guidance: 'En fazla 150-250 kelimeyle problemi, yöntemi ve beklenen sonucu özetleyin.',
        draftContent: `Bu projede ${params.targetAudience} için "${probText}" sorununa çözüm olarak "${params.idea}" geliştirilmektedir. Amaç: ${params.purpose}. Kullanılan araçlar: ${finalTech.join(', ')}.`,
      },
      {
        sectionTitle: '2. Amaç, Önem ve Özgün Değer',
        guidance: 'Mevcut çözümlerden farkınızı ve neden ihtiyaç duyulduğunu somut verilerle yazın.',
        draftContent: `${params.purpose}. Mevcut yöntemlerden farklı olarak düşük maliyetli, kullanıcı dostu ve ${params.gradeLevel} düzeyinde tekrar üretilebilir bir mimari hedeflenmektedir.`,
      },
      {
        sectionTitle: '3. Yöntem (50-150 Kelime Ölçütü)',
        guidance: 'Veri toplama, geliştirme adımları ve test ölçütlerini sıralayın.',
        draftContent: `Çalışmada tasarım odaklı geliştirme süreci izlenecektir. ${finalTech.join(', ')} ile prototip hazırlanacak; doğruluk, hız ve kullanıcı memnuniyeti test edilip bulgular tablolaştırılacaktır.`,
      },
      {
        sectionTitle: '4. Beklenen Sonuç ve Yaygın Etki',
        guidance: 'Projenin okul, ilçe (Siirt / Kurtalan) ve ülke ölçeğindeki katkısını açıklayın.',
        draftContent: `Başarılı prototip sonrasında çözümün diğer sınıflar ve okullar tarafından da kullanılması, öğrenci farkındalığının artırılması ve yarışma jürisine çalışan demo sunulması planlanmaktadır.`,
      },
    ],
    sources,
  };
}

function buildFallbackStudyQuiz(params: {
  course: string;
  topic: string;
  focusPrompt?: string;
}): StudyOutput {
  return {
    topicTitle: `${params.topic} · Çalışma Özeti`,
    summaryPoints: [
      `${params.course} dersi kapsamında "${params.topic}" başlığındaki temel kavramlar, akış adımları ve uygulama örnekleri tekrar edilmelidir.`,
      'Sınav sorularında giriş-işlem-çıkış mantığı, algoritma adımları ve günlük hayat güvenlik ilkeleri sıkça sorgulanır.',
      params.focusPrompt
        ? `Özel odak notunuz (${params.focusPrompt}) doğrultusunda uygulama ve kod izleme alıştırmaları çözmeniz önerilir.`
        : 'Konu sonundaki örnek senaryoları adım adım kağıt üzerinde takip ederek pekiştirme yapabilirsiniz.',
    ],
    keyTerms: [
      {
        term: 'Algoritma ve Akış Şeması',
        definition: 'Bir problemin çözümü için belirlenen sıralı, net ve sonlu işlem adımlarıdır.',
      },
      {
        term: 'Değişken ve Veri Tipi',
        definition: 'Program içinde sayı, metin veya mantıksal değerlerin tutulduğu adlandırılmış bellek alanlarıdır.',
      },
      {
        term: 'Koşul ve Döngü Yapıları',
        definition: 'Program akışını karara göre yönlendiren (if/else) veya tekrarlayan (for/while) kontrol yapılarıdır.',
      },
    ],
    questions: [
      {
        question: `${params.topic} konusunda bir problem çözerken ilk atılması gereken en doğru adım hangisidir?`,
        options: [
          'Problemi ve beklenen çıktıyı net biçimde tanımlamak',
          'Hiç plan yapmadan rastgele kod yazmaya başlamak',
          'Test aşamasını tamamen atlamak',
          'Sadece arayüz renklerini seçmek',
        ],
        correctIndex: 0,
        explanation: 'Her yazılım veya bilişim çözümünde ilk adım problemi, girdileri ve hedeflenen çıktıyı netleştirmektir.',
      },
      {
        question: 'Tekrarlayan işlemleri kısa ve hatasız yönetmek için programlamada en uygun yapı hangisidir?',
        options: ['Yorum satırı', 'Döngü (Loop) yapısı', 'Sabit metin', 'Dosya uzantısı'],
        correctIndex: 1,
        explanation: 'Belirli bir koşul veya sayı kadar tekrar eden işlemlerde for/while döngüleri kullanılır.',
      },
      {
        question: 'Kullanıcıdan alınan verinin işlenmeden önce kontrol edilmesi aşağıdakilerden hangisini sağlar?',
        options: [
          'Hatalı veya güvensiz girişlerin engellenmesini',
          'Ekran parlaklığının azalmasını',
          'İnternet hızının iki katına çıkmasını',
          'Programın kendiliğinden silinmesini',
        ],
        correctIndex: 0,
        explanation: 'Girdi doğrulama, hem mantık hatalarını hem de güvenlik zafiyetlerini önler.',
      },
    ],
  };
}

function buildFallbackExamAnalysis(exam: ExamResult): string {
  const weakest = [...exam.subjects].sort((a, b) => a.net - b.net).slice(0, 2);
  const weakNames = weakest.map((s) => `${s.name} (${s.net} net)`).join(', ');
  return [
    `### ${exam.examName} (${exam.examType}) Genel Değerlendirme`,
    `- **Toplam Performans:** ${exam.totalNet.toFixed(2)} / ${exam.maxTotalQuestions} net (Tahmini Puan: ${exam.estimatedScore.toFixed(1)}).`,
    weakNames
      ? `- **Öncelikli Gelişim Alanları:** ${weakNames} derslerinde yanlış soru analizi yaparak haftalık 2 tekrar oturumu planlayın.`
      : '- **Öncelikli Gelişim Alanları:** Yanlış çıkan soruların konu başlıklarını defterinize not edin.',
    '- **Haftalık Eylem Planı:** Günde en az 20 dakikalık paragraf/problem pratiği ile Bilişim & temel alan konu testlerini düzenli çözün.',
  ].join('\n');
}

export async function generateTeknofestProject(params: {
  idea: string;
  purpose: string;
  targetAudience: string;
  problem: string;
  technology: string;
  gradeLevel: string;
  targetInstitution: string;
}): Promise<TeknofestAiOutput> {
  const officialTubitakSources: GroundingSource[] = [
    {
      title: 'TÜBİTAK 2204-A Lise Öğrencileri Araştırma Projeleri Yarışması',
      uri: 'https://tubitak.gov.tr/tr/yarismalar/2204-lise-ogrencileri-arastirma-projeleri-yarismasi',
    },
    {
      title: 'TÜBİTAK 4006 Bilim Fuarları Destekleme Programı Kılavuzu (PDF)',
      uri: 'https://tubitak.gov.tr/sites/default/files/303/4006_bilim_fuarlari_kilavuzu.pdf',
    },
  ];

  const ai = getAiClient();
  if (!ai) {
    return buildFallbackTeknofestProject(params, officialTubitakSources);
  }

  const sources: GroundingSource[] = [];
  const seenUris = new Set<string>();
  let researchNotes = '';

  // Step 1: Optional grounded web search (non-fatal if search grounding quota returns 429)
  try {
    const researchPrompt = `Türkiye'deki güncel TEKNOFEST yarışma kategorileri (Lise / Ortaokul), TÜBİTAK BİDEB 2204-A Lise Öğrencileri Araştırma Projeleri Yarışması kuralları ve TÜBİTAK 4006 Bilim Fuarları Kılavuzu çerçevesinde değerlendirme yap.
Öğrencinin proje bilgileri:
- Sınıf Düzeyi: ${params.gradeLevel}
- Hedef Kurum: ${params.targetInstitution}
- Proje Fikri: ${params.idea}
- Amaç: ${params.purpose}
- Hedef Kitle: ${params.targetAudience}
- Çözdüğü Problem: ${params.problem}
- Planlanan Teknoloji: ${params.technology}

Bu projeye en uygun TEKNOFEST ve TÜBİTAK kategorilerini kısaca özetle.`;

    const searchResponse = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: researchPrompt,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const groundingChunks = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    for (const chunk of groundingChunks) {
      const uri = chunk.web?.uri;
      const title = chunk.web?.title;
      if (uri && title && !seenUris.has(uri)) {
        seenUris.add(uri);
        sources.push({ title, uri });
      }
    }
    researchNotes = searchResponse.text ?? '';
  } catch (searchErr) {
    console.warn(
      '[AI SEARCH WARN] Google Search grounding atlandı, doğrudan taslak sentezine geçiliyor:',
      searchErr instanceof Error ? searchErr.message : searchErr,
    );
  }

  for (const src of officialTubitakSources) {
    if (!seenUris.has(src.uri)) {
      seenUris.add(src.uri);
      sources.push(src);
    }
  }

  const synthesisPrompt = `Sen Reis Bedir Bilişim Teknolojileri Öğretmeni'nin öğrencilerine rehberlik eden uzman TEKNOFEST ve TÜBİTAK proje danışmanısın.
Aşağıdaki öğrenci girdilerini kullanarak öğrenciye özel, yarışma jürisinin aradığı standartlarda kapsamlı ve uygulanabilir bir proje taslağı + rapor şablonu oluştur. Tamamı Türkçe olsun.

Öğrenci Bilgileri:
- Sınıf Düzeyi: ${params.gradeLevel}
- Hedef Yarışma/Kurum: ${params.targetInstitution}
- Proje Fikri: ${params.idea}
- Amaç: ${params.purpose}
- Hedef Kitle: ${params.targetAudience}
- Çözdüğü Problem: ${params.problem}
- Teknolojiler / Yöntem: ${params.technology}

${researchNotes ? `Araştırma Bulguları:\n${researchNotes}` : ''}`;

  const synthesisConfig = {
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        projectTitle: { type: Type.STRING },
        recommendedCategories: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              competition: { type: Type.STRING },
              category: { type: Type.STRING },
              level: { type: Type.STRING },
              matchReason: { type: Type.STRING },
            },
            required: ['competition', 'category', 'level', 'matchReason'],
          },
        },
        originality: { type: Type.STRING },
        problemStatement: { type: Type.STRING },
        methodology: { type: Type.STRING },
        techStack: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        timeline: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              phase: { type: Type.STRING },
              duration: { type: Type.STRING },
              deliverable: { type: Type.STRING },
            },
            required: ['phase', 'duration', 'deliverable'],
          },
        },
        expectedImpact: { type: Type.STRING },
        reportTemplate: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              sectionTitle: { type: Type.STRING },
              guidance: { type: Type.STRING },
              draftContent: { type: Type.STRING },
            },
            required: ['sectionTitle', 'guidance', 'draftContent'],
          },
        },
      },
      required: [
        'projectTitle',
        'recommendedCategories',
        'originality',
        'problemStatement',
        'methodology',
        'techStack',
        'timeline',
        'expectedImpact',
        'reportTemplate',
      ],
    },
  };

  for (const modelName of [PRIMARY_MODEL, FALLBACK_MODEL]) {
    try {
      const synthesisResponse = await ai.models.generateContent({
        model: modelName,
        contents: synthesisPrompt,
        config: synthesisConfig,
      });
      const parsed = JSON.parse(synthesisResponse.text ?? '{}') as TeknofestAiOutput;
      if (parsed && parsed.projectTitle) {
        return {
          ...parsed,
          sources: sources.slice(0, 6),
        };
      }
    } catch (err) {
      console.warn(
        `[AI SYNTHESIS WARN] ${modelName} başarısız:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  return buildFallbackTeknofestProject(params, sources.slice(0, 6));
}

export async function generateStudyQuiz(params: {
  course: string;
  topic: string;
  focusPrompt?: string;
  pdfBase64?: string;
  pdfMimeType?: string;
}): Promise<StudyOutput> {
  const ai = getAiClient();
  if (!ai) {
    return buildFallbackStudyQuiz(params);
  }

  const textPrompt = `Sen bir Bilişim Teknolojileri ve Yazılım / Yapay Zeka Uygulamaları öğretmenisin.
Ders: ${params.course}
Konu / Odak: ${params.topic}
${params.focusPrompt ? `Öğrenci notu / özel istek: ${params.focusPrompt}` : ''}
${params.pdfBase64 ? 'Ekli ders kitabı PDF belgesini inceleyerek sadece bu içerik ve MEB kazanımları doğrultusunda sınav hazırlık materyali üret.' : 'MEB müfredatı kazanımları doğrultusunda sınava hazırlık özeti, anahtar kavramlar ve 5 adet çoktan seçmeli soru üret.'}
Tüm içerik net, öğretici ve Türkçe olsun. Her soru 4 şıklı olsun (correctIndex 0-3).`;

  const contents = params.pdfBase64
    ? {
        parts: [
          {
            inlineData: {
              mimeType: params.pdfMimeType || 'application/pdf',
              data: params.pdfBase64,
            },
          },
          { text: textPrompt },
        ],
      }
    : textPrompt;

  const studyConfig = {
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        topicTitle: { type: Type.STRING },
        summaryPoints: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        keyTerms: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              term: { type: Type.STRING },
              definition: { type: Type.STRING },
            },
            required: ['term', 'definition'],
          },
        },
        questions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
            },
            required: ['question', 'options', 'correctIndex', 'explanation'],
          },
        },
      },
      required: ['topicTitle', 'summaryPoints', 'keyTerms', 'questions'],
    },
  };

  for (const modelName of [PRIMARY_MODEL, FALLBACK_MODEL]) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents,
        config: studyConfig,
      });
      const parsed = JSON.parse(response.text ?? '{}') as StudyOutput;
      if (parsed && parsed.topicTitle && Array.isArray(parsed.questions)) {
        return parsed;
      }
    } catch (err) {
      console.warn(
        `[AI STUDY WARN] ${modelName} başarısız:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  return buildFallbackStudyQuiz(params);
}

export async function analyzeExamPerformance(exam: ExamResult, history: ExamResult[]): Promise<string> {
  const ai = getAiClient();
  if (!ai) {
    return buildFallbackExamAnalysis(exam);
  }

  const historySummary = history
    .slice(-4)
    .map((h) => `${h.examName} (${h.examType}): Toplam ${h.totalNet} net, Puan ~${h.estimatedScore}`)
    .join('\n');

  const subjectsText = exam.subjects
    .map((s) => `- ${s.name}: ${s.correct} Doğru, ${s.wrong} Yanlış, ${s.net} Net (Maks: ${s.maxQuestions})`)
    .join('\n');

  const prompt = `Sen öğrencilere TYT ve AYT koçluğu yapan bir eğitim danışmanısın.
Aşağıdaki son deneme sonucunu ve önceki geçmişi analiz et. Öğrenciye net, motive edici, somut ve ders bazlı 3 maddelik haftalık çalışma stratejisi sun.

Öğrenci: ${exam.studentName}
Sınav: ${exam.examName} (${exam.examType} - ${exam.field})
Toplam Net: ${exam.totalNet} / ${exam.maxTotalQuestions} (Tahmini Puan: ${exam.estimatedScore})

Ders Bazlı Sonuçlar:
${subjectsText}

Önceki Denemeler:
${historySummary || 'İlk kayıtlı deneme.'}

Kısa, başlıklandırılmış ve doğrudan uygulanabilir Türkçe bir analiz yaz.`;

  for (const modelName of [PRIMARY_MODEL, FALLBACK_MODEL]) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      if (response.text?.trim()) {
        return response.text;
      }
    } catch (err) {
      console.warn(
        `[AI EXAM WARN] ${modelName} başarısız:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  return buildFallbackExamAnalysis(exam);
}

export async function generateEnglishPracticeReply(params: {
  scenarioTitle: string;
  studentMessage: string;
  history: Array<{ sender: 'student' | 'coach'; text: string }>;
}): Promise<{ replyEn: string; feedbackTr: string; suggestedVocabulary: string[] }> {
  const ai = getAiClient();
  const fallback = {
    replyEn: `That's a great thought about "${params.scenarioTitle}". Could you tell me a bit more about your favorite part?`,
    feedbackTr: 'Cümleniz anlaşılır ve iletişime açık; bir sonraki mesajda bir neden-sonuç bağlacı (because/so) kullanmayı deneyebilirsiniz.',
    suggestedVocabulary: ['therefore', 'in my opinion', 'for example'],
  };

  if (!ai) {
    return fallback;
  }

  const conversation = params.history
    .slice(-6)
    .map((m) => `${m.sender === 'student' ? 'Student' : 'Partner'}: ${m.text}`)
    .join('\n');

  try {
    const response = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: `You are a supportive English speaking & dialogue partner for Turkish high school students (including YDT foreign language students).
Theme: ${params.scenarioTitle}
Recent messages:
${conversation}
Student just wrote: "${params.studentMessage}"

1) Respond naturally in English (2-3 clear sentences, A2-B2 level) continuing the dialogue and asking one follow-up question.
2) Give a short, encouraging Turkish feedback note on grammar or word choice (1-2 sentences).
3) Suggest 3 useful English words/phrases from this topic.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            replyEn: { type: Type.STRING },
            feedbackTr: { type: Type.STRING },
            suggestedVocabulary: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['replyEn', 'feedbackTr', 'suggestedVocabulary'],
        },
      },
    });

    const parsed = JSON.parse(response.text ?? '{}') as {
      replyEn?: string;
      feedbackTr?: string;
      suggestedVocabulary?: string[];
    };
    if (parsed.replyEn && parsed.feedbackTr) {
      return {
        replyEn: parsed.replyEn,
        feedbackTr: parsed.feedbackTr,
        suggestedVocabulary: parsed.suggestedVocabulary ?? [],
      };
    }
  } catch (err) {
    console.warn('[AI ENGLISH WARN]:', err instanceof Error ? err.message : err);
  }

  return fallback;
}
