/**
 * Diálogos cortos armados SOLO con lo visto en clase. Dos personajes que se alternan:
 * la línea 0 la dice A (voz masculina), la 1 B (voz femenina), y así.
 *
 * `topic` va en las líneas que piden respuesta: una respuesta vale para cualquier
 * pregunta del mismo tema, así que los distractores salen siempre de otro tema.
 */
export interface DialogueLine {
  hanzi: string;
  pinyin: string;
  meaning: string;
  topic?: string;
  /** Respuestas mal armadas a propósito (los errores típicos): van primero como distractores. */
  wrong?: string[];
}

export interface Dialogue {
  id: string;
  lessonNumber: number;
  title: string;
  lines: DialogueLine[];
}

export const DIALOGUES: Dialogue[] = [
  {
    id: "d02-presentarse",
    lessonNumber: 2,
    title: "Conocer a alguien",
    lines: [
      { hanzi: "你好！", pinyin: "Nǐ hǎo!", meaning: "¡Hola!", topic: "saludo" },
      { hanzi: "你好！", pinyin: "Nǐ hǎo!", meaning: "¡Hola!" },
      { hanzi: "你叫什么名字？", pinyin: "Nǐ jiào shénme míngzi?", meaning: "¿Cómo te llamás?", topic: "nombre" },
      { hanzi: "我叫林娜。", pinyin: "Wǒ jiào Lín Nà.", meaning: "Me llamo Lín Nà.", wrong: ["我叫什么名字。", "你叫林娜。"] },
      { hanzi: "你做什么工作？", pinyin: "Nǐ zuò shénme gōngzuò?", meaning: "¿En qué trabajás?", topic: "trabajo" },
      { hanzi: "我是程序员。", pinyin: "Wǒ shì chéngxùyuán.", meaning: "Soy programadora.", wrong: ["我做什么工作。", "你是程序员。", "我程序员是。"] },
      { hanzi: "再见！", pinyin: "Zàijiàn!", meaning: "¡Chau!" },
    ],
  },
  {
    id: "d02-chau",
    lessonNumber: 2,
    title: "Despedirse",
    lines: [
      { hanzi: "再见！", pinyin: "Zàijiàn!", meaning: "¡Chau!", topic: "despedida" },
      { hanzi: "再见！", pinyin: "Zàijiàn!", meaning: "¡Chau!" },
    ],
  },
  {
    id: "d04-como-estas",
    lessonNumber: 4,
    title: "¿Cómo estás?",
    lines: [
      { hanzi: "林娜，你好吗？", pinyin: "Lín Nà, nǐ hǎo ma?", meaning: "Lín Nà, ¿cómo estás?", topic: "como-estas" },
      { hanzi: "我很好，你呢？", pinyin: "Wǒ hěn hǎo, nǐ ne?", meaning: "Muy bien, ¿y vos?", topic: "como-estas", wrong: ["我很好吗，你呢？", "我不很好，你呢？", "我好很，你呢？"] },
      { hanzi: "也很好。", pinyin: "Yě hěn hǎo.", meaning: "También muy bien.", wrong: ["很也好。", "也很好吗？", "也好很。"] },
    ],
  },
  {
    id: "d04-no-estoy-bien",
    lessonNumber: 4,
    title: "No estoy bien",
    lines: [
      { hanzi: "力波，你好吗？", pinyin: "Lì Bō, nǐ hǎo ma?", meaning: "Lì Bō, ¿cómo estás?", topic: "como-estas" },
      { hanzi: "我不好。你呢？", pinyin: "Wǒ bù hǎo. Nǐ ne?", meaning: "No estoy bien. ¿Y vos?", topic: "como-estas", wrong: ["我不很好。你呢？", "我好不。你呢？", "我不好吗。你呢？"] },
      { hanzi: "我很好。", pinyin: "Wǒ hěn hǎo.", meaning: "Yo estoy muy bien.", wrong: ["我很好吗。", "我好很。", "你很好。"] },
    ],
  },
  {
    id: "d05-bienvenida",
    lessonNumber: 5,
    title: "Bienvenida",
    lines: [
      { hanzi: "您好！", pinyin: "Nín hǎo!", meaning: "¡Hola! (a usted)", topic: "saludo" },
      { hanzi: "您好！欢迎你！", pinyin: "Nín hǎo! Huānyíng nǐ!", meaning: "¡Hola! ¡Bienvenido!", topic: "bienvenida" },
      { hanzi: "谢谢！你是哪国人？", pinyin: "Xièxie! Nǐ shì nǎ guó rén?", meaning: "¡Gracias! ¿De qué país sos?", topic: "pais" },
      { hanzi: "我是中国人。", pinyin: "Wǒ shì Zhōngguó rén.", meaning: "Soy chino.", wrong: ["我是哪国人。", "我中国人是。", "你是中国人。"] },
    ],
  },
  {
    id: "d05-familia",
    lessonNumber: 5,
    title: "¿Quién es ella?",
    lines: [
      { hanzi: "他是哪国人？", pinyin: "Tā shì nǎ guó rén?", meaning: "¿De qué país es él?", topic: "pais" },
      { hanzi: "他是中国人。", pinyin: "Tā shì Zhōngguó rén.", meaning: "Él es chino.", wrong: ["他是哪国人。", "他中国人是。", "我是中国人。"] },
      { hanzi: "她呢？", pinyin: "Tā ne?", meaning: "¿Y ella?", topic: "pais" },
      { hanzi: "她是我妈妈，也是中国人。", pinyin: "Tā shì wǒ māma, yě shì Zhōngguó rén.", meaning: "Es mi mamá, también es china.", wrong: ["她是我妈妈，是也中国人。", "她是妈妈我，也是中国人。"] },
    ],
  },
  {
    id: "d06-cafe",
    lessonNumber: 6,
    title: "¿Café o té?",
    lines: [
      { hanzi: "你要咖啡吗？", pinyin: "Nǐ yào kāfēi ma?", meaning: "¿Querés café?", topic: "querer" },
      { hanzi: "我不要咖啡，我要茶。", pinyin: "Wǒ bù yào kāfēi, wǒ yào chá.", meaning: "No quiero café, quiero té.", wrong: ["我要不咖啡，我要茶。", "我不要咖啡吗，我要茶。", "我不咖啡要，我要茶。"] },
      { hanzi: "你要吃米饭吗？", pinyin: "Nǐ yào chī mǐfàn ma?", meaning: "¿Querés comer arroz?", topic: "querer" },
      { hanzi: "我要吃汉堡。", pinyin: "Wǒ yào chī hànbǎo.", meaning: "Quiero comer una hamburguesa.", wrong: ["我吃要汉堡。", "我要汉堡吃。", "我要吃汉堡吗？"] },
    ],
  },
  {
    id: "d06-tienda",
    lessonNumber: 6,
    title: "A la tienda",
    lines: [
      { hanzi: "你去学校吗？", pinyin: "Nǐ qù xuéxiào ma?", meaning: "¿Vas a la escuela?", topic: "ir" },
      { hanzi: "我不去学校，我去商店。", pinyin: "Wǒ bù qù xuéxiào, wǒ qù shāngdiàn.", meaning: "No voy a la escuela, voy a la tienda.", wrong: ["我去不学校，我去商店。", "我不去学校吗，我去商店。", "我不学校去，我去商店。"] },
      { hanzi: "你买什么？", pinyin: "Nǐ mǎi shénme?", meaning: "¿Qué comprás?", topic: "querer" },
      { hanzi: "我买五个苹果。", pinyin: "Wǒ mǎi wǔ ge píngguǒ.", meaning: "Compro cinco manzanas.", wrong: ["我买五苹果。", "我买五只苹果。", "我买什么苹果。"] },
    ],
  },
  {
    id: "d06-perro",
    lessonNumber: 6,
    title: "¿Tenés perro?",
    lines: [
      { hanzi: "你有狗吗？", pinyin: "Nǐ yǒu gǒu ma?", meaning: "¿Tenés perro?", topic: "tener" },
      { hanzi: "我有一只狗。", pinyin: "Wǒ yǒu yī zhī gǒu.", meaning: "Tengo un perro.", wrong: ["我有一个狗。", "我有狗一只。", "我有一只狗吗？"] },
    ],
  },
  {
    id: "d07-presentarse",
    lessonNumber: 7,
    title: "Presentarse",
    lines: [
      { hanzi: "你叫什么名字？", pinyin: "Nǐ jiào shénme míngzi?", meaning: "¿Cómo te llamás?", topic: "nombre" },
      { hanzi: "我叫力波。你呢？", pinyin: "Wǒ jiào Lì Bō. Nǐ ne?", meaning: "Me llamo Lì Bō. ¿Y vos?", topic: "nombre", wrong: ["我叫什么名字。你呢？", "你叫力波。你呢？"] },
      { hanzi: "我叫林娜。你是哪国人？", pinyin: "Wǒ jiào Lín Nà. Nǐ shì nǎ guó rén?", meaning: "Me llamo Lín Nà. ¿De qué país sos?", topic: "pais", wrong: ["我叫林娜。你是哪国人吗？", "我叫林娜。你是人哪国？"] },
      { hanzi: "我是中国人。你做什么工作？", pinyin: "Wǒ shì Zhōngguó rén. Nǐ zuò shénme gōngzuò?", meaning: "Soy chino. ¿En qué trabajás?", topic: "trabajo", wrong: ["我是哪国人。你做什么工作？", "我是中国人。你做什么工作吗？"] },
      { hanzi: "我是老师。", pinyin: "Wǒ shì lǎoshī.", meaning: "Soy profesora.", wrong: ["我是什么工作。", "你是老师。", "我老师是。"] },
    ],
  },
  {
    id: "d03-clase",
    lessonNumber: 3,
    title: "Empieza la clase",
    lines: [
      { hanzi: "同学们好！", pinyin: "Tóngxuémen hǎo!", meaning: "¡Hola, chicos!", topic: "saludo" },
      { hanzi: "老师好！", pinyin: "Lǎoshī hǎo!", meaning: "¡Hola, profe!", wrong: ["好老师！"] },
      { hanzi: "我是老师。", pinyin: "Wǒ shì lǎoshī.", meaning: "Yo soy la profesora.", topic: "trabajo" },
      { hanzi: "我们是学生。", pinyin: "Wǒmen shì xuéshēng.", meaning: "Somos estudiantes.", wrong: ["我们是学生们。", "我们学生是。"] },
    ],
  },
  {
    id: "d04-ustedes",
    lessonNumber: 4,
    title: "¿Cómo están ustedes?",
    lines: [
      { hanzi: "你们好吗？", pinyin: "Nǐmen hǎo ma?", meaning: "¿Cómo están ustedes?", topic: "como-estas" },
      { hanzi: "我们很好，你呢？", pinyin: "Wǒmen hěn hǎo, nǐ ne?", meaning: "Estamos muy bien, ¿y vos?", topic: "como-estas", wrong: ["你们很好，你呢？", "我们很好吗，你呢？", "我们不很好，你呢？"] },
      { hanzi: "我也很好。", pinyin: "Wǒ yě hěn hǎo.", meaning: "Yo también estoy muy bien.", wrong: ["我很也好。", "也我很好。", "我也很好吗？"] },
    ],
  },
  {
    id: "d05-abuelos",
    lessonNumber: 5,
    title: "¿Es tu papá?",
    lines: [
      { hanzi: "他是你爸爸吗？", pinyin: "Tā shì nǐ bàba ma?", meaning: "¿Él es tu papá?", topic: "pais" },
      { hanzi: "不是，他是我爷爷。", pinyin: "Bù shì, tā shì wǒ yéye.", meaning: "No, es mi abuelo.", wrong: ["是不，他是我爷爷。", "不是，他是爷爷我。"] },
      { hanzi: "她呢？", pinyin: "Tā ne?", meaning: "¿Y ella?", topic: "pais" },
      { hanzi: "她是我奶奶。", pinyin: "Tā shì wǒ nǎinai.", meaning: "Es mi abuela.", wrong: ["她是奶奶我。", "她我奶奶是。"] },
    ],
  },
  {
    id: "d05-manzana",
    lessonNumber: 5,
    title: "¿Comés manzana?",
    lines: [
      { hanzi: "你吃苹果吗？", pinyin: "Nǐ chī píngguǒ ma?", meaning: "¿Comés manzana?", topic: "querer" },
      { hanzi: "我吃苹果，谢谢！", pinyin: "Wǒ chī píngguǒ, xièxie!", meaning: "Sí, como manzana, ¡gracias!", wrong: ["我苹果吃，谢谢！", "我吃苹果吗，谢谢！"] },
    ],
  },
  {
    id: "d06-restaurante",
    lessonNumber: 6,
    title: "¿Vas al restaurante?",
    lines: [
      { hanzi: "你去饭馆吗？", pinyin: "Nǐ qù fànguǎn ma?", meaning: "¿Vas al restaurante?", topic: "ir" },
      { hanzi: "我去饭馆。你呢？", pinyin: "Wǒ qù fànguǎn. Nǐ ne?", meaning: "Voy al restaurante. ¿Y vos?", topic: "ir", wrong: ["我饭馆去。你呢？", "我去饭馆吗。你呢？"] },
      { hanzi: "我不去，我去医院。", pinyin: "Wǒ bù qù, wǒ qù yīyuàn.", meaning: "Yo no voy, voy al hospital.", wrong: ["我去不，我去医院。", "我不去，我医院去。"] },
    ],
  },
  {
    id: "d06-te",
    lessonNumber: 6,
    title: "En la tienda",
    lines: [
      { hanzi: "你买咖啡吗？", pinyin: "Nǐ mǎi kāfēi ma?", meaning: "¿Comprás café?", topic: "querer" },
      { hanzi: "我不买咖啡，我买茶。", pinyin: "Wǒ bù mǎi kāfēi, wǒ mǎi chá.", meaning: "No compro café, compro té.", wrong: ["我买不咖啡，我买茶。", "我不咖啡买，我买茶。"] },
    ],
  },
  {
    id: "d06-manzanas",
    lessonNumber: 6,
    title: "¿Tenés manzanas?",
    lines: [
      { hanzi: "你有苹果吗？", pinyin: "Nǐ yǒu píngguǒ ma?", meaning: "¿Tenés manzanas?", topic: "tener" },
      { hanzi: "我有三个苹果。", pinyin: "Wǒ yǒu sān ge píngguǒ.", meaning: "Tengo tres manzanas.", wrong: ["我有三苹果。", "我有三只苹果。", "我三个苹果有。"] },
    ],
  },
  {
    id: "d07-trabajo",
    lessonNumber: 7,
    title: "¿En qué trabajás?",
    lines: [
      { hanzi: "你做什么工作？", pinyin: "Nǐ zuò shénme gōngzuò?", meaning: "¿En qué trabajás?", topic: "trabajo" },
      { hanzi: "我是学生。你呢？", pinyin: "Wǒ shì xuéshēng. Nǐ ne?", meaning: "Soy estudiante. ¿Y vos?", topic: "trabajo", wrong: ["我学生是。你呢？", "我是学生吗。你呢？"] },
      { hanzi: "我是程序员。", pinyin: "Wǒ shì chéngxùyuán.", meaning: "Soy programador.", wrong: ["我做什么工作。", "你是程序员。", "我程序员是。"] },
    ],
  },
  {
    id: "d07-profe",
    lessonNumber: 7,
    title: "¿Sos profesor?",
    lines: [
      { hanzi: "你是老师吗？", pinyin: "Nǐ shì lǎoshī ma?", meaning: "¿Sos profesor?", topic: "trabajo" },
      { hanzi: "我不是老师，我是学生。", pinyin: "Wǒ bù shì lǎoshī, wǒ shì xuéshēng.", meaning: "No soy profesor, soy estudiante.", wrong: ["我是不老师，我是学生。", "我不老师是，我是学生。", "我不是老师吗，我是学生。"] },
    ],
  },
];

/** Quién dice la línea: la voz se elige por personaje. */
export const speakerOf = (lineIndex: number): "a" | "b" => (lineIndex % 2 === 0 ? "a" : "b");
