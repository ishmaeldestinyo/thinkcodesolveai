import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Share,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Clipboard from "@react-native-clipboard/clipboard";

type SavedQuestion = {
  id: string;
  question: string;
  topic: string;
  difficulty: string;
  createdAt: number;
};

type ConversationMessage = {
  role: "user" | "assistant";
  content: string;
};

type SavedConversation = {
  id: string;
  title: string;
  messages: ConversationMessage[];
  topic: string;
  createdAt: number;
};

type CodeSnippet = {
  id: string;
  title: string;
  code: string;
  language: string;
  topic: string;
  createdAt: number;
};

type LearningProgress = {
  topic: string;
  completedLessons: number;
  totalLessons: number;
  lastAccessed: number;
};

const OPENAI_API_KEY =
  ""; //replace with your openapi key

const STORAGE_QUESTIONS_KEY = "learncodeX:questions";
const STORAGE_CONVERSATIONS_KEY = "learncodeX:conversations";
const STORAGE_SNIPPETS_KEY = "learncodeX:snippets";
const STORAGE_PROGRESS_KEY = "learncodeX:progress";

const TOPICS = [
  "Python Fundamentals",
  "NumPy & Arrays",
  "Pandas & DataFrames",
  "Data Visualization",
  "Scikit-Learn Basics",
  "Machine Learning Algorithms",
  "Deep Learning & PyTorch",
  "Neural Networks",
  "Computer Vision",
  "Natural Language Processing",
  "Data Preprocessing",
  "Model Evaluation",
  "Feature Engineering",
  "TensorFlow Basics",
  "Keras & Sequential Models",
  "Transfer Learning",
  "Reinforcement Learning",
  "Time Series Analysis",
  "Deployment & Production",
  "MLOps & Best Practices",
];

const DIFFICULTY_LEVELS = ["Beginner", "Intermediate", "Advanced", "Expert"];

const LEARNING_PATHS = [
  {
    name: "Python for AI",
    topics: ["Python Fundamentals", "NumPy & Arrays", "Pandas & DataFrames"],
    description: "Master Python essentials for AI/ML development",
  },
  {
    name: "Machine Learning Fundamentals",
    topics: ["Scikit-Learn Basics", "Machine Learning Algorithms", "Model Evaluation"],
    description: "Learn core ML concepts and algorithms",
  },
  {
    name: "Deep Learning Specialist",
    topics: ["Deep Learning & PyTorch", "Neural Networks", "TensorFlow Basics"],
    description: "Become proficient in deep learning frameworks",
  },
  {
    name: "Computer Vision Track",
    topics: ["Computer Vision", "Transfer Learning", "Keras & Sequential Models"],
    description: "Build computer vision applications",
  },
  {
    name: "NLP Engineer",
    topics: ["Natural Language Processing", "Deep Learning & PyTorch", "Transfer Learning"],
    description: "Master natural language processing",
  },
];

/* ==========================================
   Helper for OpenAI Chat Completion
   ========================================== */
async function callOpenAI(
  promptMessages: { role: "system" | "user" | "assistant"; content: string }[],
  max_tokens = 2000,
  temperature = 0.7
): Promise<string> {
  const body = {
    model: "gpt-4o-mini",
    messages: promptMessages,
    max_tokens,
    temperature,
  };

  const resp = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`OpenAI error: ${resp.status} ${text}`);
  }

  const data = await resp.json();
  return data?.choices?.[0]?.message?.content ?? "";
}

/* ==========================================
   LearnCodeX AI App
   ========================================== */
export default function LearnCodeXApp() {
  // Current question/conversation
  const [question, setQuestion] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("Python Fundamentals");
  const [selectedDifficulty, setSelectedDifficulty] = useState("Beginner");
  const [currentConversation, setCurrentConversation] = useState<ConversationMessage[]>([]);
  
  // Saved data
  const [savedQuestions, setSavedQuestions] = useState<SavedQuestion[]>([]);
  const [savedConversations, setSavedConversations] = useState<SavedConversation[]>([]);
  const [savedSnippets, setSavedSnippets] = useState<CodeSnippet[]>([]);
  const [learningProgress, setLearningProgress] = useState<LearningProgress[]>([]);

  // UI states
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"learn" | "practice" | "code" | "progress" | "saved">("learn");
  const [showTopicPicker, setShowTopicPicker] = useState(false);
  const [showDifficultyPicker, setShowDifficultyPicker] = useState(false);

  // Practice mode states
  const [practiceMode, setPracticeMode] = useState<"challenge" | "debug" | "explain">("challenge");
  const [codeInput, setCodeInput] = useState("");
  const [practiceResult, setPracticeResult] = useState("");

  /* ==========================================
     Load Saved Data
     ========================================== */
  useEffect(() => {
    (async () => {
      try {
        const q = await AsyncStorage.getItem(STORAGE_QUESTIONS_KEY);
        const c = await AsyncStorage.getItem(STORAGE_CONVERSATIONS_KEY);
        const s = await AsyncStorage.getItem(STORAGE_SNIPPETS_KEY);
        const p = await AsyncStorage.getItem(STORAGE_PROGRESS_KEY);
        
        if (q) setSavedQuestions(JSON.parse(q));
        if (c) setSavedConversations(JSON.parse(c));
        if (s) setSavedSnippets(JSON.parse(s));
        if (p) setLearningProgress(JSON.parse(p));
      } catch (e) {
        console.warn("Load storage error", e);
      }
    })();
  }, []);

  /* ==========================================
     Storage Helpers
     ========================================== */
  const persistQuestions = async (next: SavedQuestion[]) => {
    setSavedQuestions(next);
    await AsyncStorage.setItem(STORAGE_QUESTIONS_KEY, JSON.stringify(next));
  };

  const persistConversations = async (next: SavedConversation[]) => {
    setSavedConversations(next);
    await AsyncStorage.setItem(STORAGE_CONVERSATIONS_KEY, JSON.stringify(next));
  };

  const persistSnippets = async (next: CodeSnippet[]) => {
    setSavedSnippets(next);
    await AsyncStorage.setItem(STORAGE_SNIPPETS_KEY, JSON.stringify(next));
  };

  const persistProgress = async (next: LearningProgress[]) => {
    setLearningProgress(next);
    await AsyncStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(next));
  };

  const updateProgress = async (topic: string, increment: boolean = true) => {
    const existing = learningProgress.find(p => p.topic === topic);
    let next: LearningProgress[];
    
    if (existing) {
      next = learningProgress.map(p => 
        p.topic === topic 
          ? { ...p, completedLessons: increment ? p.completedLessons + 1 : p.completedLessons, lastAccessed: Date.now() }
          : p
      );
    } else {
      const newProgress: LearningProgress = {
        topic,
        completedLessons: increment ? 1 : 0,
        totalLessons: 10,
        lastAccessed: Date.now(),
      };
      next = [...learningProgress, newProgress];
    }
    
    await persistProgress(next);
  };

  const saveCurrentQuestion = async () => {
    if (!question.trim()) {
      Alert.alert("Empty question", "Please enter a question first.");
      return;
    }
    const entry: SavedQuestion = {
      id: `${Date.now()}`,
      question: question,
      topic: selectedTopic,
      difficulty: selectedDifficulty,
      createdAt: Date.now(),
    };
    const next = [entry, ...savedQuestions];
    await persistQuestions(next);
    Alert.alert("Saved", "Question saved for later.");
  };

  const saveConversation = async () => {
    if (currentConversation.length === 0) {
      Alert.alert("Empty", "No conversation to save.");
      return;
    }

    const firstQuestion = currentConversation.find(m => m.role === "user")?.content || "Untitled";
    const entry: SavedConversation = {
      id: `${Date.now()}`,
      title: firstQuestion.substring(0, 50) + (firstQuestion.length > 50 ? "..." : ""),
      messages: currentConversation,
      topic: selectedTopic,
      createdAt: Date.now(),
    };

    const next = [entry, ...savedConversations];
    await persistConversations(next);
    Alert.alert("Saved", "Conversation saved successfully.");
  };

  const saveCodeSnippet = async (title: string, code: string, language: string) => {
    const entry: CodeSnippet = {
      id: `${Date.now()}`,
      title,
      code,
      language,
      topic: selectedTopic,
      createdAt: Date.now(),
    };
    const next = [entry, ...savedSnippets];
    await persistSnippets(next);
    Alert.alert("Saved", "Code snippet saved successfully.");
  };

  const deleteQuestion = async (id: string) => {
    const next = savedQuestions.filter((q) => q.id !== id);
    await persistQuestions(next);
  };

  const deleteConversation = async (id: string) => {
    const next = savedConversations.filter((c) => c.id !== id);
    await persistConversations(next);
  };

  const deleteSnippet = async (id: string) => {
    const next = savedSnippets.filter((s) => s.id !== id);
    await persistSnippets(next);
  };

  const loadQuestion = (q: SavedQuestion) => {
    setQuestion(q.question);
    setSelectedTopic(q.topic);
    setSelectedDifficulty(q.difficulty);
    setActiveTab("learn");
  };

  const loadConversation = (c: SavedConversation) => {
    setCurrentConversation(c.messages);
    setSelectedTopic(c.topic);
    setActiveTab("learn");
  };

  /* ==========================================
     Utility
     ========================================== */
  const safeShowError = (e: unknown) => {
    console.error(e);
    Alert.alert("Error", (e as Error)?.message ?? "Unknown error");
  };

  const copyToClipboard = (text: string) => {
    Clipboard.setString(text);
    Alert.alert("Copied", "Text copied to clipboard.");
  };

  const shareText = async (text: string) => {
    try {
      await Share.share({ message: text });
    } catch { }
  };

  /* ==========================================
     Ask Question (Learn Tab)
     ========================================== */
  const askQuestion = async () => {
    if (!question.trim()) {
      Alert.alert("Empty question", "Please enter a question about AI/ML programming.");
      return;
    }

    setLoading(true);

    try {
      const systemPrompt = `You are LearnCodeX AI, an expert AI/ML programming instructor specializing in practical, hands-on learning.

Your role is to:
- Teach Python, NumPy, Pandas, Scikit-Learn, PyTorch, TensorFlow, and other AI/ML libraries
- Provide clear, beginner-friendly to advanced explanations with code examples
- Use practical, real-world examples and projects
- Break down complex concepts into digestible steps
- Include runnable code snippets when helpful
- Explain both theory and implementation
- Suggest exercises and practice problems
- Debug code and explain errors
- Recommend best practices and common pitfalls to avoid

Current Topic: ${selectedTopic}
Difficulty Level: ${selectedDifficulty}

Teaching Style:
- Use concrete examples and analogies
- Provide step-by-step explanations
- Include code snippets formatted with proper syntax
- Encourage hands-on practice
- Build from fundamentals to advanced concepts

Provide comprehensive, educational answers that help learners progress from novice to mastery.`;

      const messages = [
        { role: "system" as const, content: systemPrompt },
        ...currentConversation,
        { role: "user" as const, content: question },
      ];

      const response = await callOpenAI(messages, 2000, 0.7);

      const newConversation = [
        ...currentConversation,
        { role: "user" as const, content: question },
        { role: "assistant" as const, content: response },
      ];

      setCurrentConversation(newConversation);
      setQuestion("");
      
      // Update progress
      await updateProgress(selectedTopic);
    } catch (e) {
      safeShowError(e);
    } finally {
      setLoading(false);
    }
  };

  /* ==========================================
     Practice Mode Functions
     ========================================== */
  const generateChallenge = async () => {
    setLoading(true);
    setPracticeResult("");

    try {
      const prompt = [
        {
          role: "system",
          content: `You are a coding instructor creating practice challenges for ${selectedTopic} at ${selectedDifficulty} level.`,
        },
        {
          role: "user",
          content: `Generate a coding challenge for ${selectedTopic} at ${selectedDifficulty} level. Include:
1. Problem description
2. Input/output examples
3. Constraints
4. Hints (if appropriate for difficulty level)

Make it practical and relevant to real-world AI/ML applications.`,
        },
      ];

      const response = await callOpenAI(prompt, 1500, 0.8);
      setPracticeResult(response);
    } catch (e) {
      safeShowError(e);
    } finally {
      setLoading(false);
    }
  };

  const debugCode = async () => {
    if (!codeInput.trim()) {
      Alert.alert("Empty code", "Please paste code to debug.");
      return;
    }

    setLoading(true);
    setPracticeResult("");

    try {
      const prompt = [
        {
          role: "system",
          content: `You are an expert code debugger for AI/ML code. Analyze code, find bugs, and provide fixes with explanations.`,
        },
        {
          role: "user",
          content: `Debug this code related to ${selectedTopic}:\n\n${codeInput}\n\nProvide:
1. Identified issues
2. Fixed code
3. Explanation of the bugs
4. Best practices to avoid similar issues`,
        },
      ];

      const response = await callOpenAI(prompt, 2000, 0.7);
      setPracticeResult(response);
    } catch (e) {
      safeShowError(e);
    } finally {
      setLoading(false);
    }
  };

  const explainCode = async () => {
    if (!codeInput.trim()) {
      Alert.alert("Empty code", "Please paste code to explain.");
      return;
    }

    setLoading(true);
    setPracticeResult("");

    try {
      const prompt = [
        {
          role: "system",
          content: `You are an expert code explainer for AI/ML code. Break down code line-by-line for learners at ${selectedDifficulty} level.`,
        },
        {
          role: "user",
          content: `Explain this code related to ${selectedTopic} in detail:\n\n${codeInput}\n\nProvide:
1. Line-by-line explanation
2. Key concepts used
3. How it works overall
4. Potential improvements or variations`,
        },
      ];

      const response = await callOpenAI(prompt, 2000, 0.7);
      setPracticeResult(response);
    } catch (e) {
      safeShowError(e);
    } finally {
      setLoading(false);
    }
  };

  /* ==========================================
     Quick Start Guides
     ========================================== */
  const quickGuides = [
    { topic: "Python Fundamentals", title: "Python Basics for AI", icon: "🐍" },
    { topic: "NumPy & Arrays", title: "NumPy Quick Start", icon: "🔢" },
    { topic: "Pandas & DataFrames", title: "Pandas Essentials", icon: "🐼" },
    { topic: "Scikit-Learn Basics", title: "Your First ML Model", icon: "🤖" },
    { topic: "Deep Learning & PyTorch", title: "PyTorch Intro", icon: "🔥" },
    { topic: "Neural Networks", title: "Build a Neural Net", icon: "🧠" },
  ];

  const handleQuickGuide = async (guide: typeof quickGuides[0]) => {
    setSelectedTopic(guide.topic);
    setQuestion(`Give me a comprehensive quick start guide for ${guide.title}`);
    setActiveTab("learn");
  };

  /* ==========================================
     New Conversation
     ========================================== */
  const startNewConversation = () => {
    setCurrentConversation([]);
    setQuestion("");
  };

  /* ==========================================
     Generate Code Examples
     ========================================== */
  const generateCodeExample = async (topic: string, exampleType: string) => {
    setLoading(true);

    try {
      const prompt = [
        {
          role: "system",
          content: `You are a code example generator for AI/ML topics. Create clear, well-commented, runnable code examples.`,
        },
        {
          role: "user",
          content: `Generate a ${exampleType} code example for ${topic} at ${selectedDifficulty} level. Include:
- Clear comments
- Proper error handling
- Best practices
- Expected output

Make it practical and ready to run.`,
        },
      ];

      const response = await callOpenAI(prompt, 1800, 0.7);
      
      const newMsg: ConversationMessage[] = [
        ...currentConversation,
        { role: "user", content: `Generate ${exampleType} example for ${topic}` },
        { role: "assistant", content: response },
      ];
      
      setCurrentConversation(newMsg);
      setActiveTab("learn");
    } catch (e) {
      safeShowError(e);
    } finally {
      setLoading(false);
    }
  };

  /* ==========================================
     Render Functions
     ========================================== */
  const renderLearnTab = () => (
    <View>
      {/* Topic & Difficulty Selectors */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Learning Focus</Text>
        
        <TouchableOpacity
          style={styles.selectorButton}
          onPress={() => setShowTopicPicker(!showTopicPicker)}
        >
          <Text style={styles.selectorLabel}>Topic:</Text>
          <Text style={styles.selectorText}>{selectedTopic}</Text>
          <Text style={styles.selectorArrow}>{showTopicPicker ? "▲" : "▼"}</Text>
        </TouchableOpacity>

        {showTopicPicker && (
          <ScrollView style={styles.pickerList} nestedScrollEnabled>
            {TOPICS.map((topic) => (
              <TouchableOpacity
                key={topic}
                style={styles.pickerItem}
                onPress={() => {
                  setSelectedTopic(topic);
                  setShowTopicPicker(false);
                }}
              >
                <Text style={styles.pickerItemText}>{topic}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <TouchableOpacity
          style={[styles.selectorButton, { marginTop: 10 }]}
          onPress={() => setShowDifficultyPicker(!showDifficultyPicker)}
        >
          <Text style={styles.selectorLabel}>Level:</Text>
          <Text style={styles.selectorText}>{selectedDifficulty}</Text>
          <Text style={styles.selectorArrow}>{showDifficultyPicker ? "▲" : "▼"}</Text>
        </TouchableOpacity>

        {showDifficultyPicker && (
          <View style={styles.pickerList}>
            {DIFFICULTY_LEVELS.map((level) => (
              <TouchableOpacity
                key={level}
                style={styles.pickerItem}
                onPress={() => {
                  setSelectedDifficulty(level);
                  setShowDifficultyPicker(false);
                }}
              >
                <Text style={styles.pickerItemText}>{level}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Quick Start Guides */}
      {currentConversation.length === 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🚀 Quick Start Guides</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {quickGuides.map((guide, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.quickGuideBtn}
                onPress={() => handleQuickGuide(guide)}
              >
                <Text style={styles.guideIcon}>{guide.icon}</Text>
                <Text style={styles.guideText}>{guide.title}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Conversation History */}
      {currentConversation.length > 0 && (
        <View style={styles.card}>
          <View style={styles.conversationHeader}>
            <Text style={styles.cardTitle}>💬 Learning Session</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity style={styles.smallBtn} onPress={saveConversation}>
                <Text style={styles.smallBtnText}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.smallBtn} onPress={startNewConversation}>
                <Text style={styles.smallBtnText}>New</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={styles.messageContainer}>
            {currentConversation.map((msg, idx) => (
              <View
                key={idx}
                style={[
                  styles.messageBubble,
                  msg.role === "user" ? styles.userBubble : styles.aiBubble,
                ]}
              >
                <Text style={styles.messageRole}>
                  {msg.role === "user" ? "You" : "LearnCodeX AI"}
                </Text>
                <Text style={styles.messageText}>{msg.content}</Text>
                {msg.role === "assistant" && (
                  <View style={styles.messageActions}>
                    <TouchableOpacity onPress={() => copyToClipboard(msg.content)}>
                      <Text style={styles.messageActionText}>Copy</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => shareText(msg.content)}>
                      <Text style={styles.messageActionText}>Share</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Ask Question Input */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Ask Your Question</Text>
        <TextInput
          value={question}
          onChangeText={setQuestion}
          placeholder="e.g., How do I create a neural network in PyTorch?"
          placeholderTextColor="#A0D7FF"
          style={styles.questionInput}
          multiline
          textAlignVertical="top"
        />

        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
            onPress={askQuestion}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>Ask Question</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={saveCurrentQuestion}>
            <Text style={styles.secondaryBtnText}>Save</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderPracticeTab = () => (
    <View>
      {/* Practice Mode Selector */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🎯 Practice Mode</Text>
        <View style={styles.modeSelector}>
          <TouchableOpacity
            style={[styles.modeBtn, practiceMode === "challenge" && styles.activeModeBtn]}
            onPress={() => setPracticeMode("challenge")}
          >
            <Text style={[styles.modeBtnText, practiceMode === "challenge" && styles.activeModeBtnText]}>
              Challenge
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, practiceMode === "debug" && styles.activeModeBtn]}
            onPress={() => setPracticeMode("debug")}
          >
            <Text style={[styles.modeBtnText, practiceMode === "debug" && styles.activeModeBtnText]}>
              Debug
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, practiceMode === "explain" && styles.activeModeBtn]}
            onPress={() => setPracticeMode("explain")}
          >
            <Text style={[styles.modeBtnText, practiceMode === "explain" && styles.activeModeBtnText]}>
              Explain
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Challenge Mode */}
      {practiceMode === "challenge" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📝 Coding Challenge</Text>
          <Text style={styles.cardSubtitle}>
            Get a practice problem for {selectedTopic} ({selectedDifficulty})
          </Text>
          
          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
            onPress={generateChallenge}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>Generate Challenge</Text>
            )}
          </TouchableOpacity>

          {practiceResult && (
            <View style={styles.resultCard}>
              <Text style={styles.resultText}>{practiceResult}</Text>
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => copyToClipboard(practiceResult)}
                >
                  <Text style={styles.actionBtnText}>Copy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => shareText(practiceResult)}
                >
                  <Text style={styles.actionBtnText}>Share</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Debug Mode */}
      {practiceMode === "debug" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🐛 Debug Code</Text>
          <Text style={styles.cardSubtitle}>
            Paste your code and get detailed debugging help
          </Text>
          
          <TextInput
            value={codeInput}
            onChangeText={setCodeInput}
            placeholder="Paste your code here..."
            placeholderTextColor="#A0D7FF"
            style={styles.codeInput}
            multiline
            textAlignVertical="top"
          />

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
            onPress={debugCode}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>Debug Code</Text>
            )}
          </TouchableOpacity>

          {practiceResult && (
            <View style={styles.resultCard}>
              <Text style={styles.resultText}>{practiceResult}</Text>
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => copyToClipboard(practiceResult)}
                >
                  <Text style={styles.actionBtnText}>Copy</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Explain Mode */}
      {practiceMode === "explain" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📖 Explain Code</Text>
          <Text style={styles.cardSubtitle}>
            Paste code to get a detailed explanation
          </Text>
          
          <TextInput
            value={codeInput}
            onChangeText={setCodeInput}
            placeholder="Paste code to explain..."
            placeholderTextColor="#A0D7FF"
            style={styles.codeInput}
            multiline
            textAlignVertical="top"
          />

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
            onPress={explainCode}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>Explain Code</Text>
            )}
          </TouchableOpacity>

          {practiceResult && (
            <View style={styles.resultCard}>
              <Text style={styles.resultText}>{practiceResult}</Text>
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => copyToClipboard(practiceResult)}
                >
                  <Text style={styles.actionBtnText}>Copy</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );

  const renderCodeTab = () => (
    <View>
      {/* Code Example Generator */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>💻 Code Examples</Text>
        <Text style={styles.cardSubtitle}>
          Generate practical code examples for {selectedTopic}
        </Text>

        <View style={styles.examplesGrid}>
          <TouchableOpacity
            style={styles.exampleBtn}
            onPress={() => generateCodeExample(selectedTopic, "basic")}
          >
            <Text style={styles.exampleBtnText}>Basic Example</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.exampleBtn}
            onPress={() => generateCodeExample(selectedTopic, "advanced")}
          >
            <Text style={styles.exampleBtnText}>Advanced Example</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.exampleBtn}
            onPress={() => generateCodeExample(selectedTopic, "project")}
          >
            <Text style={styles.exampleBtnText}>Mini Project</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.exampleBtn}
            onPress={() => generateCodeExample(selectedTopic, "real-world")}
          >
            <Text style={styles.exampleBtnText}>Real-World Use</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Saved Code Snippets */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📚 Saved Snippets</Text>
        {savedSnippets.length > 0 ? (
          savedSnippets.slice(0, 5).map((snippet) => (
            <View key={snippet.id} style={styles.savedItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.savedTitle}>{snippet.title}</Text>
                <Text style={styles.savedMeta}>
                  {snippet.language} • {snippet.topic}
                </Text>
                <Text style={styles.savedMeta} numberOfLines={2}>
                  {snippet.code.substring(0, 80)}...
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => copyToClipboard(snippet.code)}
                >
                  <Text style={styles.iconBtnText}>Copy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.iconBtn, styles.deleteBtn]}
                  onPress={() => deleteSnippet(snippet.id)}
                >
                  <Text style={styles.iconBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No saved snippets yet. Save code from your conversations!</Text>
        )}
        
        {savedSnippets.length > 5 && (
          <TouchableOpacity
            style={styles.viewAllBtn}
            onPress={() => setActiveTab("saved")}
          >
            <Text style={styles.viewAllText}>View All Snippets →</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Learning Paths */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🗺️ Learning Paths</Text>
        {LEARNING_PATHS.map((path, idx) => (
          <View key={idx} style={styles.pathCard}>
            <Text style={styles.pathName}>{path.name}</Text>
            <Text style={styles.pathDescription}>{path.description}</Text>
            <View style={styles.pathTopics}>
              {path.topics.map((topic, i) => (
                <Text key={i} style={styles.pathTopic}>• {topic}</Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  const renderProgressTab = () => {
    const totalCompleted = learningProgress.reduce((sum, p) => sum + p.completedLessons, 0);
    const recentTopics = [...learningProgress]
      .sort((a, b) => b.lastAccessed - a.lastAccessed)
      .slice(0, 5);

    return (
      <View>
        {/* Overall Stats */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📊 Your Progress</Text>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{totalCompleted}</Text>
              <Text style={styles.statLabel}>Lessons Completed</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{learningProgress.length}</Text>
              <Text style={styles.statLabel}>Topics Started</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{savedConversations.length}</Text>
              <Text style={styles.statLabel}>Conversations</Text>
            </View>
          </View>
        </View>

        {/* Topic Progress */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📈 Topic Progress</Text>
          {learningProgress.length > 0 ? (
            learningProgress.map((prog, idx) => (
              <View key={idx} style={styles.progressItem}>
                <Text style={styles.progressTopic}>{prog.topic}</Text>
                <View style={styles.progressBarContainer}>
                  <View
                    style={[
                      styles.progressBar,
                      { width: `${(prog.completedLessons / prog.totalLessons) * 100}%` }
                    ]}
                  />
                </View>
                <Text style={styles.progressText}>
                  {prog.completedLessons} / {prog.totalLessons} lessons
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>Start learning to track your progress!</Text>
          )}
        </View>

        {/* Recent Activity */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🕐 Recent Activity</Text>
          {recentTopics.length > 0 ? (
            recentTopics.map((topic, idx) => (
              <View key={idx} style={styles.activityItem}>
                <Text style={styles.activityTopic}>{topic.topic}</Text>
                <Text style={styles.activityTime}>
                  {new Date(topic.lastAccessed).toLocaleDateString()}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No recent activity</Text>
          )}
        </View>

        {/* Achievements */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🏆 Achievements</Text>
          <View style={styles.achievementsGrid}>
            {totalCompleted >= 5 && (
              <View style={styles.achievementBadge}>
                <Text style={styles.badgeIcon}>🌟</Text>
                <Text style={styles.badgeText}>First Steps</Text>
              </View>
            )}
            {totalCompleted >= 20 && (
              <View style={styles.achievementBadge}>
                <Text style={styles.badgeIcon}>🚀</Text>
                <Text style={styles.badgeText}>Fast Learner</Text>
              </View>
            )}
            {learningProgress.length >= 5 && (
              <View style={styles.achievementBadge}>
                <Text style={styles.badgeIcon}>📚</Text>
                <Text style={styles.badgeText}>Explorer</Text>
              </View>
            )}
            {savedSnippets.length >= 10 && (
              <View style={styles.achievementBadge}>
                <Text style={styles.badgeIcon}>💾</Text>
                <Text style={styles.badgeText}>Collector</Text>
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  const renderSavedTab = () => (
    <View>
      {/* Saved Conversations */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>💬 Saved Conversations</Text>
        {savedConversations.length > 0 ? (
          savedConversations.map((conv) => (
            <View key={conv.id} style={styles.savedItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.savedTitle}>{conv.title}</Text>
                <Text style={styles.savedMeta}>
                  {conv.topic} • {new Date(conv.createdAt).toLocaleDateString()}
                </Text>
                <Text style={styles.savedMeta}>{conv.messages.length} messages</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => loadConversation(conv)}
                >
                  <Text style={styles.iconBtnText}>Load</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.iconBtn, styles.deleteBtn]}
                  onPress={() => deleteConversation(conv.id)}
                >
                  <Text style={styles.iconBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No saved conversations yet.</Text>
        )}
      </View>

      {/* Saved Questions */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>❓ Saved Questions</Text>
        {savedQuestions.length > 0 ? (
          savedQuestions.map((q) => (
            <View key={q.id} style={styles.savedItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.savedQuestion}>{q.question}</Text>
                <Text style={styles.savedMeta}>
                  {q.topic} • {q.difficulty} • {new Date(q.createdAt).toLocaleDateString()}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TouchableOpacity style={styles.iconBtn} onPress={() => loadQuestion(q)}>
                  <Text style={styles.iconBtnText}>Load</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.iconBtn, styles.deleteBtn]}
                  onPress={() => deleteQuestion(q.id)}
                >
                  <Text style={styles.iconBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No saved questions yet.</Text>
        )}
      </View>

      {/* Saved Code Snippets */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>💻 Code Snippets</Text>
        {savedSnippets.length > 0 ? (
          savedSnippets.map((snippet) => (
            <View key={snippet.id} style={styles.savedItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.savedTitle}>{snippet.title}</Text>
                <Text style={styles.savedMeta}>
                  {snippet.language} • {snippet.topic}
                </Text>
                <ScrollView horizontal>
                  <Text style={styles.codePreview}>{snippet.code}</Text>
                </ScrollView>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => copyToClipboard(snippet.code)}
                >
                  <Text style={styles.iconBtnText}>Copy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.iconBtn, styles.deleteBtn]}
                  onPress={() => deleteSnippet(snippet.id)}
                >
                  <Text style={styles.iconBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No saved code snippets yet.</Text>
        )}
      </View>
    </View>
  );

  /* ==========================================
     Main Render
     ========================================== */
  return (
    <SafeAreaView style={styles.appContainer}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>LearnCodeX AI</Text>
        <Text style={styles.headerSubtitle}>
          Master AI/ML Programming • Python to PyTorch
        </Text>
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "learn" && styles.activeTab]}
          onPress={() => setActiveTab("learn")}
        >
          <Text style={[styles.tabText, activeTab === "learn" && styles.activeTabText]}>
            Learn
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === "practice" && styles.activeTab]}
          onPress={() => setActiveTab("practice")}
        >
          <Text style={[styles.tabText, activeTab === "practice" && styles.activeTabText]}>
            Practice
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === "code" && styles.activeTab]}
          onPress={() => setActiveTab("code")}
        >
          <Text style={[styles.tabText, activeTab === "code" && styles.activeTabText]}>
            Code
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === "progress" && styles.activeTab]}
          onPress={() => setActiveTab("progress")}
        >
          <Text style={[styles.tabText, activeTab === "progress" && styles.activeTabText]}>
            Progress
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === "saved" && styles.activeTab]}
          onPress={() => setActiveTab("saved")}
        >
          <Text style={[styles.tabText, activeTab === "saved" && styles.activeTabText]}>
            Saved
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
        {activeTab === "learn" && renderLearnTab()}
        {activeTab === "practice" && renderPracticeTab()}
        {activeTab === "code" && renderCodeTab()}
        {activeTab === "progress" && renderProgressTab()}
        {activeTab === "saved" && renderSavedTab()}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

/* ==========================================
   Styles - LearnCodeX Color Scheme
   ========================================== */
const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: "#2299FB",
  },

  header: {
    padding: 20,
    paddingTop: 10,
    backgroundColor: "#2299FB",
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#E5F3FF",
  },

  tabBar: {
    flexDirection: "row",
    backgroundColor: "#1A7DD9",
    paddingHorizontal: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  activeTab: {
    borderBottomColor: "#FFFFFF",
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#B3DDFF",
  },
  activeTabText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  content: {
    flex: 1,
  },
  contentInner: {
    padding: 16,
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1A7DD9",
    marginBottom: 8,
  },
  cardSubtitle: {
    fontSize: 14,
    color: "#5AA3E0",
    marginBottom: 12,
  },

  selectorButton: {
    backgroundColor: "#F0F8FF",
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#2299FB",
    flexDirection: "row",
    alignItems: "center",
  },
  selectorLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1A7DD9",
    marginRight: 8,
  },
  selectorText: {
    flex: 1,
    color: "#2299FB",
    fontSize: 16,
    fontWeight: "600",
  },
  selectorArrow: {
    color: "#2299FB",
    fontSize: 14,
  },

  pickerList: {
    marginTop: 8,
    maxHeight: 300,
  },
  pickerItem: {
    backgroundColor: "#F0F8FF",
    padding: 12,
    borderRadius: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#D0E8FF",
  },
  pickerItemText: {
    color: "#1A7DD9",
    fontSize: 15,
  },

  quickGuideBtn: {
    backgroundColor: "#F0F8FF",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginRight: 10,
    borderWidth: 2,
    borderColor: "#2299FB",
    alignItems: "center",
    minWidth: 140,
  },
  guideIcon: {
    fontSize: 28,
    marginBottom: 4,
  },
  guideText: {
    color: "#1A7DD9",
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },

  conversationHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  smallBtn: {
    backgroundColor: "#2299FB",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  smallBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },

  messageContainer: {
    maxHeight: 400,
  },
  messageBubble: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  userBubble: {
    backgroundColor: "#E5F3FF",
    borderWidth: 1,
    borderColor: "#2299FB",
    alignSelf: "flex-end",
    maxWidth: "85%",
  },
  aiBubble: {
    backgroundColor: "#F0F8FF",
    borderWidth: 1,
    borderColor: "#5AA3E0",
    alignSelf: "flex-start",
    maxWidth: "85%",
  },
  messageRole: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1A7DD9",
    marginBottom: 4,
  },
  messageText: {
    fontSize: 15,
    color: "#1F2937",
    lineHeight: 22,
  },
  messageActions: {
    flexDirection: "row",
    marginTop: 8,
    gap: 12,
  },
  messageActionText: {
    fontSize: 12,
    color: "#2299FB",
    fontWeight: "600",
  },

  questionInput: {
    backgroundColor: "#F0F8FF",
    borderRadius: 10,
    padding: 14,
    color: "#1F2937",
    fontSize: 15,
    minHeight: 100,
    borderWidth: 1,
    borderColor: "#2299FB",
    marginBottom: 12,
  },

  codeInput: {
    backgroundColor: "#F0F8FF",
    borderRadius: 10,
    padding: 14,
    color: "#1F2937",
    fontSize: 13,
    fontFamily: "monospace",
    minHeight: 200,
    borderWidth: 1,
    borderColor: "#2299FB",
    marginBottom: 12,
  },

  buttonRow: {
    flexDirection: "row",
    gap: 10,
  },

  primaryBtn: {
    backgroundColor: "#2299FB",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 10,
    flex: 1,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  disabledBtn: {
    opacity: 0.5,
  },

  secondaryBtn: {
    backgroundColor: "#F0F8FF",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#2299FB",
    alignItems: "center",
  },
  secondaryBtnText: {
    color: "#2299FB",
    fontSize: 14,
    fontWeight: "700",
  },

  resultCard: {
    marginTop: 16,
    backgroundColor: "#F0F8FF",
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#2299FB",
  },
  resultText: {
    color: "#1F2937",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
  },

  actionBtn: {
    backgroundColor: "#2299FB",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  actionBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },

  modeSelector: {
    flexDirection: "row",
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    backgroundColor: "#F0F8FF",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#D0E8FF",
  },
  activeModeBtn: {
    backgroundColor: "#2299FB",
    borderColor: "#2299FB",
  },
  modeBtnText: {
    color: "#2299FB",
    fontSize: 14,
    fontWeight: "700",
  },
  activeModeBtnText: {
    color: "#FFFFFF",
  },

  examplesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  exampleBtn: {
    backgroundColor: "#F0F8FF",
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#2299FB",
    flex: 1,
    minWidth: "45%",
    alignItems: "center",
  },
  exampleBtnText: {
    color: "#2299FB",
    fontSize: 14,
    fontWeight: "700",
  },

  pathCard: {
    backgroundColor: "#F0F8FF",
    padding: 14,
    borderRadius: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#D0E8FF",
  },
  pathName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1A7DD9",
    marginBottom: 4,
  },
  pathDescription: {
    fontSize: 13,
    color: "#5AA3E0",
    marginBottom: 8,
  },
  pathTopics: {
    marginTop: 6,
  },
  pathTopic: {
    fontSize: 12,
    color: "#1F2937",
    marginTop: 2,
  },

  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: "#F0F8FF",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2299FB",
  },
  statNumber: {
    fontSize: 28,
    fontWeight: "800",
    color: "#2299FB",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: "#5AA3E0",
    textAlign: "center",
  },

  progressItem: {
    marginTop: 12,
  },
  progressTopic: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1A7DD9",
    marginBottom: 6,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: "#E5F3FF",
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBar: {
    height: "100%",
    backgroundColor: "#2299FB",
  },
  progressText: {
    fontSize: 12,
    color: "#5AA3E0",
    marginTop: 4,
  },

  activityItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E5F3FF",
  },
  activityTopic: {
    fontSize: 14,
    color: "#1A7DD9",
    fontWeight: "600",
  },
  activityTime: {
    fontSize: 12,
    color: "#5AA3E0",
  },

  achievementsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  achievementBadge: {
    backgroundColor: "#F0F8FF",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#2299FB",
    minWidth: "28%",
  },
  badgeIcon: {
    fontSize: 36,
    marginBottom: 6,
  },
  badgeText: {
    fontSize: 11,
    color: "#1A7DD9",
    fontWeight: "700",
    textAlign: "center",
  },

  savedItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5F3FF",
  },
  savedTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1A7DD9",
    marginBottom: 4,
  },
  savedQuestion: {
    fontSize: 14,
    color: "#1F2937",
    marginBottom: 4,
  },
  savedMeta: {
    fontSize: 12,
    color: "#5AA3E0",
    marginTop: 2,
  },

  codePreview: {
    fontSize: 11,
    fontFamily: "monospace",
    color: "#1F2937",
    backgroundColor: "#F0F8FF",
    padding: 8,
    borderRadius: 6,
    marginTop: 4,
  },

  iconBtn: {
    backgroundColor: "#2299FB",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  iconBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  deleteBtn: {
    backgroundColor: "#EF4444",
  },

  emptyText: {
    color: "#5AA3E0",
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 20,
  },

  viewAllBtn: {
    marginTop: 10,
    alignItems: "center",
  },
  viewAllText: {
    color: "#2299FB",
    fontSize: 14,
    fontWeight: "700",
  },
});