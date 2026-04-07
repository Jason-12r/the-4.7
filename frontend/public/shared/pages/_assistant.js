/**
 * AI 助手页面脚本
 * 集成 Live2D 看板娘 + AI 对话 + 营销辅助功能
 */

// ===================== 配置 =====================
const AI_CONFIG = {
    // 后端代理接口
    assistantEndpoint: '/api/assistant/chat',
    
    // 助手系统提示
    systemPrompt: `你是"小E"，一个专业、友善的AI营销助手。你具备以下能力：

1. **营销策略咨询**：能够根据商家类型、目标人群等给出营销建议
2. **文案创作指导**：指导用户如何撰写各平台（小红书、朋友圈、抖音等）的内容
3. **表单填写辅助**：帮助用户理解和填写表单字段
4. **问题解答**：解答关于营销平台使用的各类问题

请用友好、专业的语气回复，适当使用emoji，保持回答简洁有条理。`,
    
    // 欢迎语
    welcomeMessage: `👋 你好！我是小E，你的智能营销助手。

我可以帮助你：
• 填写营销方案信息
• 推荐合适的营销策略
• 解答平台使用问题

有什么我可以帮你的吗？`,

    // 示例问题
    exampleQuestions: [
        '如何写小红书文案？',
        '推荐促销方案',
        '目标人群怎么定？',
        '怎么提升转化率？',
        '帮我填写商家信息',
        '有哪些营销活动类型？'
    ]
};

// ===================== 状态管理 =====================
const state = {
    messages: [],          // 对话历史
    isLoading: false,      // 是否正在等待回复
    petMood: '开心工作中', // 小E当前状态
    conversationContext: {}, // 对话上下文
    suggestions: [],
    pendingAttachments: [],
    conversationId: 'default'
};

const STORAGE_KEY = 'stitch_assistant_threads';

// ===================== DOM 元素 =====================
let elements = {};

// ===================== 工具函数 =====================
function $(selector) {
    if (!elements.container) {
        elements.container = document.querySelector('main');
    }
    return elements.container?.querySelector(selector);
}

function getCurrentHostPage() {
    try {
        const parentHash = window.parent?.location?.hash || window.location.hash || '';
        const raw = parentHash.replace(/^#\/?/, '');
        const page = raw.split('?')[0] || 'assistant';
        const supportedPages = new Set(['auth', 'factory', 'workbench', 'results', 'task-trace', 'tasks-archive', 'merchants', 'products', 'campaigns', 'favorites', 'analytics', 'settings', 'prompt-lab', 'assistant', 'status', '404']);
        return supportedPages.has(page) ? page : 'assistant';
    } catch {
        return 'assistant';
    }
}

function getCurrentHostContext() {
    const currentPage = getCurrentHostPage();
    return {
        currentPage,
        pageLabel: currentPage === 'assistant' ? 'AI 助手小E' : currentPage,
        source: 'assistant-page',
    };
}

function createParticle() {
    const particle = document.createElement('div');
    particle.className = 'drift-particle';
    particle.style.left = Math.random() * 100 + '%';
    particle.style.animationDelay = Math.random() * 8 + 's';
    particle.style.animationDuration = (6 + Math.random() * 4) + 's';
    document.getElementById('particles')?.appendChild(particle);
}

function readConversationStore() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { activeId: 'default', threads: [] };
        const parsed = JSON.parse(raw);
        return {
            activeId: typeof parsed?.activeId === 'string' ? parsed.activeId : 'default',
            threads: Array.isArray(parsed?.threads) ? parsed.threads : []
        };
    } catch {
        return { activeId: 'default', threads: [] };
    }
}

function writeConversationStore(store) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (error) {
        console.warn('保存对话记录失败:', error);
    }
}

function getConversationThread(conversationId = state.conversationId) {
    const store = readConversationStore();
    return store.threads.find((thread) => thread.id === conversationId) || null;
}

function upsertConversationThread(nextThread) {
    const store = readConversationStore();
    const index = store.threads.findIndex((thread) => thread.id === nextThread.id);
    if (index >= 0) {
        store.threads[index] = nextThread;
    } else {
        store.threads.unshift(nextThread);
    }
    store.activeId = nextThread.id;
    writeConversationStore(store);
}

function buildConversationTitle(messages = []) {
    const firstUserMessage = messages.find((message) => message.role === 'user' && String(message.content || '').trim());
    const raw = String(firstUserMessage?.content || '新的对话').trim().replace(/\s+/g, ' ');
    return raw.length > 24 ? `${raw.slice(0, 24)}...` : raw;
}

function persistCurrentConversation() {
    const messages = state.messages.map((message) => ({
        role: message.role,
        content: message.content,
        timestamp: message.timestamp,
        attachments: Array.isArray(message.attachments) ? message.attachments : [],
        suggestions: Array.isArray(message.suggestions) ? message.suggestions : [],
    }));

    upsertConversationThread({
        id: state.conversationId,
        title: buildConversationTitle(messages),
        createdAt: getConversationThread()?.createdAt || Date.now(),
        updatedAt: Date.now(),
        messages,
    });
}

function createNewConversation() {
    state.conversationId = `assistant_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    state.messages = [];
    state.pendingAttachments = [];
    renderConversation();
}

function loadConversationFromStorage() {
    const store = readConversationStore();
    const activeThread = store.threads.find((thread) => thread.id === store.activeId) || store.threads[0] || null;
    state.conversationId = activeThread?.id || 'default';
    state.messages = Array.isArray(activeThread?.messages)
        ? activeThread.messages.map((message) => ({
            role: message.role,
            content: message.content,
            timestamp: message.timestamp || Date.now(),
            attachments: Array.isArray(message.attachments) ? message.attachments : [],
            suggestions: Array.isArray(message.suggestions) ? message.suggestions : [],
        }))
        : [];
    state.pendingAttachments = [];
    return state.messages;
}

function renderConversation() {
    const container = document.getElementById('chat-messages');
    if (!container) return;

    if (!state.messages.length) {
        container.innerHTML = `
            <div class="chat-bubble flex gap-3">
                <div class="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-accent">smart_toy</span>
                </div>
                <div class="bg-slate-800/50 rounded-2xl rounded-tl-none p-4 max-w-lg">
                    <p class="text-sm text-slate-200 leading-relaxed">
                        👋 你好！我是你的智能营销助手小E。<br><br>
                        我可以帮助你：<br>
                        • 填写营销方案信息<br>
                        • 推荐合适的营销策略<br>
                        • 解答平台使用问题<br><br>
                        有什么我可以帮你的吗？
                    </p>
                </div>
            </div>
        `;
        return;
    }

    container.innerHTML = '';
    state.messages.forEach((message) => renderMessage(message.role, message.content, message));
    persistCurrentConversation();
}

function resizeImageToDataUrl(file, maxSize = 1024, quality = 0.86) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('图片读取失败'));
        reader.onload = () => {
            const image = new Image();
            image.onerror = () => reject(new Error('图片加载失败'));
            image.onload = () => {
                const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
                const width = Math.max(1, Math.round(image.width * scale));
                const height = Math.max(1, Math.round(image.height * scale));
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const context = canvas.getContext('2d');
                if (!context) {
                    reject(new Error('无法处理图片'));
                    return;
                }
                context.drawImage(image, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            image.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

async function handleImageUpload(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const accepted = files.filter((file) => file.type.startsWith('image/')).slice(0, 3);
    if (!accepted.length) {
        window.Stitch?.toast?.('只支持图片文件', 'error');
        return;
    }

    const nextAttachments = [];
    for (const file of accepted) {
        if (file.size > 8 * 1024 * 1024) {
            window.Stitch?.toast?.(`图片 ${file.name} 超过 8MB，已跳过`, 'error');
            continue;
        }
        try {
            const dataUrl = await resizeImageToDataUrl(file);
            nextAttachments.push({
                name: file.name,
                type: file.type,
                dataUrl,
                size: file.size,
            });
        } catch (error) {
            console.error('图片处理失败:', error);
            window.Stitch?.toast?.(`图片 ${file.name} 处理失败`, 'error');
        }
    }

    state.pendingAttachments = nextAttachments;
    renderPendingAttachments();
}

function renderPendingAttachments() {
    const panel = document.getElementById('attachment-preview');
    if (!panel) return;

    const container = panel.querySelector('[data-role="attachment-preview-list"]');
    if (!container) return;

    const items = Array.isArray(state.pendingAttachments) ? state.pendingAttachments : [];
    if (!items.length) {
        panel.classList.add('hidden');
        container.innerHTML = '';
        return;
    }

    container.innerHTML = items.map((attachment, index) => `
        <div class="relative group w-20 h-20 rounded-xl overflow-hidden border border-accent/20 bg-slate-800/50">
            <img src="${attachment.dataUrl}" alt="${escapeHtml(attachment.name)}" class="w-full h-full object-cover" />
            <button data-remove-attachment="${index}" class="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">×</button>
        </div>
    `).join('');

    container.querySelectorAll('[data-remove-attachment]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const index = Number(btn.getAttribute('data-remove-attachment'));
            state.pendingAttachments.splice(index, 1);
            renderPendingAttachments();
        });
    });

    panel.classList.remove('hidden');
}

// ===================== AI 对话功能 =====================
async function sendToAI(userMessage, attachments = []) {
    if (state.isLoading) return;
    
    state.isLoading = true;
    updateSendButton();
    
    try {
        const normalizedAttachments = Array.isArray(attachments) ? attachments : [];
        const payload = {
            message: userMessage,
            history: state.messages.slice(-12).map(m => ({ role: m.role, content: m.content })),
            context: {
                ...state.conversationContext,
                ...getCurrentHostContext(),
                page: 'assistant',
                scene: 'marketing-helper',
                petMood: state.petMood
            },
            page: 'assistant',
            scene: 'marketing-helper',
            petMood: state.petMood,
            currentPage: getCurrentHostPage(),
            attachments: normalizedAttachments,
        };

        const api = window.Stitch?.api;
        let data;

        if (api) {
            data = await api(AI_CONFIG.assistantEndpoint, {
                method: 'POST',
                body: payload
            });
        } else {
            const response = await fetch(`${window.API_BASE || ''}${AI_CONFIG.assistantEndpoint}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(window.Stitch?.getToken?.() ? { Authorization: `Bearer ${window.Stitch.getToken()}` } : {})
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`API 请求失败: ${response.status}`);
            }

            data = await response.json();
        }

        return {
            reply: data.reply || '抱歉，我现在无法回答这个问题。',
            suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
            mood: data.mood || '认真思考中'
        };
        
    } catch (error) {
        console.error('AI 请求错误:', error);
        return {
            reply: `😅 抱歉，出了点小问题：${error.message}。请稍后再试。`,
            suggestions: [],
            mood: '有点抱歉'
        };
    } finally {
        state.isLoading = false;
        updateSendButton();
    }
}

function addMessage(role, content, extra = {}) {
    state.messages.push({ role, content, timestamp: Date.now(), ...extra });
    persistCurrentConversation();
    renderMessage(role, content, extra);
    updateConversationSidebar();
}

function renderMessage(role, content, extra = {}) {
    const container = document.getElementById('chat-messages');
    if (!container) return;
    
    const messageEl = document.createElement('div');
    messageEl.className = 'chat-bubble flex gap-3';
    
    if (role === 'user') {
        const attachments = Array.isArray(extra.attachments) ? extra.attachments : [];
        const attachmentMarkup = attachments.length ? `
            <div class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${attachments.map((attachment) => `
                    <figure class="overflow-hidden rounded-xl border border-white/10 bg-slate-950/40">
                        <img src="${attachment.dataUrl}" alt="${escapeHtml(attachment.name)}" class="w-full max-h-64 object-cover" />
                        <figcaption class="px-3 py-2 text-[11px] text-slate-400 truncate">${escapeHtml(attachment.name)}</figcaption>
                    </figure>
                `).join('')}
            </div>
        ` : '';

        messageEl.innerHTML = `
            <div class="ml-auto">
                <div class="bg-primary/20 rounded-2xl rounded-tr-none p-4 max-w-lg">
                    <p class="text-sm text-slate-200">${escapeHtml(content)}</p>
                    ${attachmentMarkup}
                </div>
            </div>
            <div class="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-primary">person</span>
            </div>
        `;
    } else {
        const suggestions = Array.isArray(extra.suggestions) ? extra.suggestions : [];
        const suggestionMarkup = suggestions.length ? `
            <div class="mt-3 flex flex-wrap gap-2">
                ${suggestions.map((item) => `
                    <button class="assistant-suggestion px-3 py-1.5 rounded-lg bg-accent/10 hover:bg-accent/20 text-accent text-xs transition-all border border-accent/20">
                        ${escapeHtml(item)}
                    </button>
                `).join('')}
            </div>
        ` : '';

        messageEl.innerHTML = `
            <div class="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-accent">smart_toy</span>
            </div>
            <div class="bg-slate-800/50 rounded-2xl rounded-tl-none p-4 max-w-lg">
                <p class="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">${formatAIResponse(content)}</p>
                ${suggestionMarkup}
            </div>
        `;
    }
    
    container.appendChild(messageEl);
    container.scrollTop = container.scrollHeight;

    messageEl.querySelectorAll('.assistant-suggestion').forEach((btn) => {
        btn.addEventListener('click', () => {
            const input = document.getElementById('chat-input');
            if (input) {
                input.value = btn.textContent.trim();
                input.focus();
                input.dispatchEvent(new Event('input', { bubbles: true }));
            }
        });
    });
}

function renderTypingIndicator() {
    const container = document.getElementById('chat-messages');
    if (!container) return;
    
    const indicator = document.createElement('div');
    indicator.id = 'typing-indicator';
    indicator.className = 'chat-bubble flex gap-3';
    indicator.innerHTML = `
        <div class="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-accent">smart_toy</span>
        </div>
        <div class="bg-slate-800/50 rounded-2xl rounded-tl-none p-4">
            <div class="typing-indicator flex gap-1">
                <span class="w-2 h-2 rounded-full bg-accent"></span>
                <span class="w-2 h-2 rounded-full bg-accent"></span>
                <span class="w-2 h-2 rounded-full bg-accent"></span>
            </div>
        </div>
    `;
    container.appendChild(indicator);
    container.scrollTop = container.scrollHeight;
}

function removeTypingIndicator() {
    document.getElementById('typing-indicator')?.remove();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatAIResponse(text) {
    // 基础转义
    let formatted = escapeHtml(text);
    
    // 格式化列表
    formatted = formatted.replace(/^• (.+)$/gm, '<span class="text-primary">•</span> $1<br>');
    formatted = formatted.replace(/^(\d+)\. (.+)$/gm, '<span class="text-accent">$1.</span> $2<br>');
    
    // 格式化代码块
    formatted = formatted.replace(/`([^`]+)`/g, '<code class="bg-slate-700/50 px-1.5 py-0.5 rounded text-primary text-xs">$1</code>');
    
    // 高亮关键词
    const keywords = ['小红书', '朋友圈', '抖音', '微博', '视频号', '营销', '文案', '促销', '转化率'];
    keywords.forEach(kw => {
        const regex = new RegExp(`(${kw})`, 'gi');
        formatted = formatted.replace(regex, '<span class="text-accent">$1</span>');
    });
    
    return formatted;
}

function updateSendButton() {
    const btn = document.getElementById('btn-send');
    if (!btn) return;
    
    if (state.isLoading) {
        btn.innerHTML = '<span class="material-symbols-outlined text-xl animate-spin">progress_activity</span>';
        btn.disabled = true;
    } else {
        btn.innerHTML = '<span class="material-symbols-outlined text-xl">send</span>';
        btn.disabled = false;
    }
}

async function handleSend() {
    const input = document.getElementById('chat-input');
    if (!input) return;
    
    const message = input.value.trim();
    if (!message || state.isLoading) return;
    
    // 清空输入
    input.value = '';

    const attachments = Array.isArray(state.pendingAttachments) ? state.pendingAttachments : [];
    state.pendingAttachments = [];
    renderPendingAttachments();
    
    // 添加用户消息
    addMessage('user', message, { attachments });
    
    // 显示 typing 状态
    renderTypingIndicator();
    speakGlobalPet('我正在整理你的问题，马上给你建议。', '小E');
    
    // 发送请求
    const response = await sendToAI(message, attachments);
    
    // 移除 typing 状态
    removeTypingIndicator();
    
    // 添加 AI 回复
    state.suggestions = response.suggestions || [];
    addMessage('assistant', response.reply, { suggestions: response.suggestions });
    renderAssistantSuggestions(response.suggestions);
    
    // 更新小E状态
    updatePetMood(response.mood || '认真思考中', '💭');
    speakGlobalPet(response.reply || '我已经帮你整理好建议了。', '小E');
}

// ===================== 小E 状态更新 =====================
function updatePetMood(mood, icon = '😊') {
    state.petMood = mood;
    const moodEl = document.getElementById('pet-mood');
    if (moodEl) {
        moodEl.textContent = `${icon} ${mood}`;
    }
}

function speakGlobalPet(message, source = '小E') {
    const pet = window.Stitch?.pet;
    if (!pet?.speak || !message) return;
    pet.speak(message, source);
}

function showPetReaction(type) {
    const reactions = {
        'happy': { mood: '真棒！', icon: '🎉' },
        'thinking': { mood: '让我想想...', icon: '🤔' },
        'helpful': { mood: '很高兴帮到你！', icon: '✨' },
        'excited': { mood: '这个话题很有趣！', icon: '😊' },
        'default': { mood: '开心工作中', icon: '😊' }
    };
    
    const reaction = reactions[type] || reactions['default'];
    updatePetMood(reaction.mood, reaction.icon);
    speakGlobalPet(`${reaction.icon} ${reaction.mood}`, '小E');
}

// ===================== 示例问题 =====================
function toggleExamples() {
    const panel = document.getElementById('examples-panel');
    if (!panel) return;
    
    const isHidden = panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !isHidden);
    
    if (isHidden) {
        renderExamples();
    }
}

function renderExamples() {
    const panel = document.getElementById('examples-panel');
    if (!panel) return;
    
    const container = panel.querySelector('.flex.flex-wrap');
    if (!container) return;
    
    container.innerHTML = AI_CONFIG.exampleQuestions.map(q => `
        <button class="example-btn px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-sm transition-all">
            ${escapeHtml(q)}
        </button>
    `).join('');
    
    // 绑定点击事件
    container.querySelectorAll('.example-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const input = document.getElementById('chat-input');
            if (input) {
                input.value = btn.textContent.trim();
                input.focus();
            }
            panel.classList.add('hidden');
        });
    });
}

// ===================== 帮助弹窗 =====================
function toggleHelpModal(show) {
    const modal = document.getElementById('help-modal');
    if (!modal) return;
    
    if (show) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    } else {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

// ===================== 快捷功能 =====================
function handleQuickAction(action) {
    const prompts = {
        'fill': '我想填写营销方案表单，你能帮我填写商家信息、商品信息和活动内容吗？请给我一些建议。',
        'strategy': '请推荐一些适合新店开业的营销策略，目标人群是25-35岁的年轻女性。',
        'troubleshoot': '我是第一次使用这个平台，请问有哪些主要功能？我该如何开始创建第一个营销方案？'
    };
    
    const input = document.getElementById('chat-input');
    if (input && prompts[action]) {
        input.value = prompts[action];
        input.focus();
    }
    
    showPetReaction('helpful');
    speakGlobalPet(prompts[action] || '我可以帮你快速开始。', '快捷操作');
}

function renderAssistantSuggestions(suggestions = []) {
    const panel = document.getElementById('assistant-suggestions');
    if (!panel) return;

    const container = panel.querySelector('[data-role="assistant-suggestion-list"]');
    if (!container) return;

    const items = Array.isArray(suggestions) ? suggestions.filter(Boolean).slice(0, 3) : [];
    state.suggestions = items;

    if (!items.length) {
        panel.classList.add('hidden');
        container.innerHTML = '';
        return;
    }

    container.innerHTML = items.map((item) => `
        <button class="assistant-suggestion-chip px-3 py-2 rounded-xl bg-accent/10 hover:bg-accent/20 text-accent text-xs text-left transition-all border border-accent/20">
            ${escapeHtml(item)}
        </button>
    `).join('');

    container.querySelectorAll('.assistant-suggestion-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
            const input = document.getElementById('chat-input');
            if (input) {
                input.value = btn.textContent.trim();
                input.focus();
                input.dispatchEvent(new Event('input', { bubbles: true }));
            }
        });
    });

    panel.classList.remove('hidden');
}

function formatConversationTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '';
    const now = Date.now();
    const diffHours = Math.floor((now - date.getTime()) / (1000 * 60 * 60));
    if (diffHours < 1) return '刚刚';
    if (diffHours < 24) return `${diffHours} 小时前`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} 天前`;
    return `${date.getMonth() + 1}/${date.getDate()}`;
}

function getConversationStoreSnapshot() {
    return readConversationStore();
}

function setActiveConversation(conversationId) {
    if (!conversationId) return;
    persistCurrentConversation();

    const store = readConversationStore();
    const thread = store.threads.find((item) => item.id === conversationId);
    if (!thread) return;

    state.conversationId = thread.id;
    state.messages = Array.isArray(thread.messages)
        ? thread.messages.map((message) => ({
            role: message.role,
            content: message.content,
            timestamp: message.timestamp || Date.now(),
            attachments: Array.isArray(message.attachments) ? message.attachments : [],
            suggestions: Array.isArray(message.suggestions) ? message.suggestions : [],
        }))
        : [];
    state.pendingAttachments = [];
    renderPendingAttachments();
    renderConversation();
    renderAssistantSuggestions([]);
    updateConversationSidebar();
    updatePetMood('正在查看历史会话', '💬');
    speakGlobalPet('我正在帮你查看这段历史对话。', '会话管理');
}

function deleteConversation(conversationId) {
    const store = readConversationStore();
    const filtered = store.threads.filter((thread) => thread.id !== conversationId);
    const nextActive = store.activeId === conversationId ? filtered[0]?.id || 'default' : store.activeId;
    writeConversationStore({ activeId: nextActive, threads: filtered });

    if (state.conversationId === conversationId) {
        state.conversationId = nextActive;
        const nextThread = filtered.find((thread) => thread.id === nextActive) || null;
        state.messages = Array.isArray(nextThread?.messages)
            ? nextThread.messages.map((message) => ({
                role: message.role,
                content: message.content,
                timestamp: message.timestamp || Date.now(),
                attachments: Array.isArray(message.attachments) ? message.attachments : [],
                suggestions: Array.isArray(message.suggestions) ? message.suggestions : [],
            }))
            : [];
        renderConversation();
        renderPendingAttachments();
    }

    updateConversationSidebar();
}

function updateConversationSidebar() {
    const container = document.getElementById('conversation-list');
    if (!container) return;

    const store = getConversationStoreSnapshot();
    const threads = Array.isArray(store.threads) ? store.threads : [];

    if (!threads.length) {
        container.innerHTML = `
            <div class="rounded-2xl border border-dashed border-slate-700/60 bg-slate-900/30 p-4 text-sm text-slate-500 leading-relaxed">
                还没有保存的对话。你可以先和小E聊几句，系统会自动保留记录。
            </div>
        `;
        return;
    }

    container.innerHTML = threads.map((thread) => {
        const isActive = thread.id === state.conversationId;
        const previewMessage = Array.isArray(thread.messages) ? thread.messages.find((message) => message.role === 'user') : null;
        const preview = String(previewMessage?.content || '新的对话').trim().replace(/\s+/g, ' ');
        return `
            <article class="group rounded-2xl border ${isActive ? 'border-accent/50 bg-accent/10' : 'border-slate-800/70 bg-slate-900/40 hover:border-slate-700'} p-3 transition-all">
                <button class="w-full text-left" data-conversation-id="${thread.id}">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <p class="text-sm font-semibold ${isActive ? 'text-accent' : 'text-slate-100'} truncate">${escapeHtml(thread.title || '新的对话')}</p>
                            <p class="mt-1 text-[11px] text-slate-500 truncate">${escapeHtml(preview)}</p>
                        </div>
                        <span class="text-[10px] text-slate-500 shrink-0">${escapeHtml(formatConversationTime(thread.updatedAt || thread.createdAt))}</span>
                    </div>
                </button>
                <div class="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>${Array.isArray(thread.messages) ? thread.messages.length : 0} 条消息</span>
                    <button class="opacity-0 group-hover:opacity-100 transition-opacity text-rose-300 hover:text-rose-200" data-delete-conversation="${thread.id}">删除</button>
                </div>
            </article>
        `;
    }).join('');

    container.querySelectorAll('[data-conversation-id]').forEach((button) => {
        button.addEventListener('click', () => setActiveConversation(button.getAttribute('data-conversation-id')));
    });

    container.querySelectorAll('[data-delete-conversation]').forEach((button) => {
        button.addEventListener('click', (event) => {
            event.stopPropagation();
            deleteConversation(button.getAttribute('data-delete-conversation'));
        });
    });
}

// ===================== 清空对话 =====================
function clearChat() {
    createNewConversation();
    state.suggestions = [];
    updatePetMood('开心工作中', '😊');
    renderAssistantSuggestions([]);
    updateConversationSidebar();
    window.Stitch?.toast?.('对话已清空', 'success');
    speakGlobalPet('对话已经清空，可以开始新的任务。', '会话管理');
}

// ===================== 快捷键绑定 =====================
function setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        // Enter 发送消息（Shift+Enter 换行）
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
        
        // Escape 关闭弹窗
        if (e.key === 'Escape') {
            toggleHelpModal(false);
        }
    });
}

// ===================== 初始化 =====================
function init() {
    // 等待 DOM 加载完成
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
        return;
    }
    
    // 创建背景粒子
    for (let i = 0; i < 15; i++) {
        createParticle();
    }

    state.conversationContext = {
        ...state.conversationContext,
        ...getCurrentHostContext(),
    };

    loadConversationFromStorage();

    state.conversationContext = {
        ...state.conversationContext,
        ...getCurrentHostContext(),
    };

    if (state.conversationContext.currentPage && state.conversationContext.currentPage !== 'assistant') {
        const contextLabel = state.conversationContext.pageLabel || state.conversationContext.currentPage;
        const welcomeHint = `你现在打开的是「${contextLabel}」页面，我会优先给你这个页面相关的操作建议。`;
        const container = document.getElementById('chat-messages');
        if (container && !container.querySelector('[data-context-hint]')) {
            const hint = document.createElement('div');
            hint.dataset.contextHint = '1';
            hint.className = 'mb-3 rounded-xl border border-accent/20 bg-accent/10 px-4 py-3 text-xs text-accent';
            hint.textContent = welcomeHint;
            container.prepend(hint);
        }
    }

    renderConversation();
    renderPendingAttachments();
        updateConversationSidebar();
    
    // 绑定事件监听器
        document.getElementById('btn-new-chat')?.addEventListener('click', () => {
            createNewConversation();
            updateConversationSidebar();
            renderAssistantSuggestions([]);
            renderPendingAttachments();
            updatePetMood('开启新对话', '✨');
            speakGlobalPet('我们开始一段新的对话吧。', '会话管理');
        });
    document.getElementById('btn-send')?.addEventListener('click', handleSend);
    document.getElementById('btn-upload-image')?.addEventListener('click', () => document.getElementById('chat-image-input')?.click());
    document.getElementById('chat-image-input')?.addEventListener('change', (event) => {
        handleImageUpload(event.target.files);
        event.target.value = '';
    });
    document.getElementById('chat-input')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    });
    
    document.getElementById('btn-clear')?.addEventListener('click', clearChat);
    document.getElementById('btn-examples')?.addEventListener('click', toggleExamples);
    document.getElementById('btn-help')?.addEventListener('click', () => toggleHelpModal(true));
    document.getElementById('close-help')?.addEventListener('click', () => toggleHelpModal(false));
    
    // 快捷操作按钮
    document.getElementById('guide-fill')?.addEventListener('click', () => handleQuickAction('fill'));
    document.getElementById('guide-strategy')?.addEventListener('click', () => handleQuickAction('strategy'));
    document.getElementById('guide-troubleshoot')?.addEventListener('click', () => handleQuickAction('troubleshoot'));
    
    // 点击示例问题
    document.querySelectorAll('.example-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const input = document.getElementById('chat-input');
            if (input) {
                input.value = btn.textContent.trim();
                input.focus();
            }
        });
    });
    
    // 关闭弹窗
    document.getElementById('help-modal')?.addEventListener('click', (e) => {
        if (e.target.id === 'help-modal') {
            toggleHelpModal(false);
        }
    });
    
    // 设置快捷键
    setupKeyboardShortcuts();
    
    // 自动调整输入框高度
    const input = document.getElementById('chat-input');
    if (input) {
        input.addEventListener('input', () => {
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 150) + 'px';
        });
    }
    
    console.log('🤖 AI 助手已初始化');
}

// 启动
init();

// 暴露给全局，用于外部调用
window.AIAssistant = {
    sendMessage: handleSend,
    clearChat,
    updatePetMood,
    showPetReaction,
    getMessages: () => state.messages
};
