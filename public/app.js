const STORAGE_KEY = "zjnu-retest-simulator";
const TIMER_INTERVAL_MS = 1000;
const DEFAULT_WEIGHTS = {
  english: 20,
  professional: 30,
  project: 25,
  random: 25,
};
const TARGET_DURATION_MIN_MS = 15 * 60 * 1000;
const TARGET_DURATION_MAX_MS = 20 * 60 * 1000;
const DEFAULT_AI_CONFIG = {
  baseUrl: "",
  apiKey: "",
  model: "",
};
const TOKEN_KEY = "zjnu-retest-token";
const USER_KEY = "zjnu-retest-user";
const VIEW_KEY = "zjnu-retest-view";

const stageConfigs = [
  {
    id: "english",
    index: "Stage 01",
    title: "英语口语两道问题",
    description: "以自我介绍、学业规划、性格与压力应对为主，重点看表达完整度、语法与临场状态。",
    count: 2,
    issueTags: ["发音不稳", "语法错误", "词汇单一", "逻辑跳跃", "回答太短", "模板感强"],
  },
  {
    id: "professional",
    index: "Stage 02",
    title: "专业课问答两道问题",
    description: "从操作系统、数据结构、数据库、网络等高频考点中随机抽题，考查定义、原理、对比和举例能力。",
    count: 2,
    issueTags: ["定义模糊", "原理不清", "对比不准", "举例不足", "术语错误", "追问失守"],
  },
  {
    id: "project",
    index: "Stage 03",
    title: "毕设项目提问",
    description: "围绕毕设或核心项目的目标、技术选型、性能指标、个人贡献和复盘展开，可继续延伸追问。",
    count: 2,
    issueTags: ["项目目标不清", "技术选型弱", "个人贡献模糊", "细节说不深", "性能指标缺失", "复盘不足"],
  },
  {
    id: "random",
    index: "Stage 04",
    title: "随机问答",
    description: "覆盖 AI 热点、本科项目、竞赛经历、科研兴趣和抗压表现，重点看思考深度与表达组织能力。",
    count: 2,
    issueTags: ["热点储备浅", "观点空泛", "经历叙述散", "缺少反思", "延展不足", "应变较弱"],
  },
];

const questionBanks = {
  english: [
    {
      id: "e1",
      category: "自我介绍",
      question: "Please introduce yourself in one minute.",
      subtitle: "请做一个一分钟英文自我介绍。",
      answer:
        "建议结构：1）姓名、本科院校、专业；2）核心课程或研究兴趣；3）一段项目/比赛经历；4）为什么报考浙江师范大学。\n示例思路：Good morning, professors. My name is ... I am majoring in Computer Science at ... During my undergraduate study, I built a solid foundation in data structures, operating systems and computer networks. I have participated in ... project, where I was mainly responsible for .... I want to pursue graduate study at Zhejiang Normal University because I hope to strengthen my engineering ability and research vision in .... Thank you.",
    },
    {
      id: "e11",
      category: "自我介绍",
      question: "Can you give us a brief self-introduction?",
      subtitle: "你能做一个简短的自我介绍吗？",
      answer:
        "这是文档里的同义高频题，回答可更简洁。建议控制在 40 到 60 秒：姓名、本科信息、两门核心课程或一个项目经历、报考动机。重点是语速稳定、句子简单、不要临场拼复杂从句。",
    },
    {
      id: "e2",
      category: "个人认知",
      question: "What kind of person do you think you are?",
      subtitle: "你认为自己是一个什么样的人？",
      answer:
        "高分回答不要空喊形容词，建议选 2 个特质并配例子。可用结构：I think I am a disciplined and curious person. When I meet a new problem, I like to break it down and verify it with experiments. For example, in my undergraduate project, ... 结尾回到研究生阶段：These qualities will help me keep learning and doing research steadily.",
    },
    {
      id: "e3",
      category: "优缺点",
      question: "What are your strengths and weaknesses?",
      subtitle: "你的优点和缺点是什么？",
      answer:
        "推荐答法：优点 1 个配证据，缺点 1 个配改进动作。示例：My strength is persistence. Once I set a goal, I keep improving step by step. For instance, ... As for weakness, I used to feel nervous when speaking in public, but I have been improving it by practicing presentations and mock interviews. 重点是缺点不要致命，且必须说明正在改。",
    },
    {
      id: "e4",
      category: "专业动机",
      question: "Why did you choose this major?",
      subtitle: "你为什么选择这个专业？",
      answer:
        "回答应该包含兴趣来源 + 学习体验 + 未来方向。可说：I chose this major because I have always been interested in how software systems solve real-world problems. During my study, courses such as data structures and database systems helped me realize the beauty of logical thinking and system design. I hope to continue developing in this field in graduate school.",
    },
    {
      id: "e12",
      category: "专业动机",
      question: "Why are you interested in computer science?",
      subtitle: "扩展题：你为什么对计算机科学感兴趣？",
      answer:
        "这道题仍然围绕文档里的“为什么选择专业”。可以少讲决定，多讲兴趣形成过程，例如编程启蒙、课程体验、项目实践。结尾落到读研动机：I want to deepen both my theoretical understanding and practical ability in this field.",
    },
    {
      id: "e5",
      category: "学业规划",
      question: "Do you have any academic goals for the next three years?",
      subtitle: "未来三年你有什么学业目标？",
      answer:
        "建议分三层：课程基础、项目/科研、职业方向。示例：In the first year, I want to strengthen my theoretical foundation. In the second year, I hope to join meaningful projects and improve my research ability. In the final stage, I want to focus on a clear direction and prepare for either further study or an engineering career.",
    },
    {
      id: "e6",
      category: "录取后规划",
      question: "What will you do if you are admitted?",
      subtitle: "如果你被录取了，你会怎么做？",
      answer:
        "核心是具体、踏实。可按“适应环境-补基础-找方向”回答：If I am admitted, I will first adapt to the new academic environment and review core subjects. Then I will actively communicate with teachers, read papers, and participate in projects. I also want to improve my coding and academic writing skills so that I can make steady progress.",
    },
    {
      id: "e7",
      category: "职业规划",
      question: "What are your career plans after graduation?",
      subtitle: "毕业后你的职业规划是什么？",
      answer:
        "回答可保持开放但要有主线：After graduation, I hope to work in a technical position related to software development, data engineering, or AI applications. During graduate study, I want to understand my strengths better through courses and projects. In the long term, I hope to become an engineer who can combine theory with practical problem solving.",
    },
    {
      id: "e13",
      category: "职业规划",
      question: "What kind of job do you want to do in the future?",
      subtitle: "扩展题：你未来想从事什么样的工作？",
      answer:
        "这是对职业规划题的自然追问。答题时建议给出一个主方向，例如 software development、data analysis、AI application engineer，再补一句为什么适合你，以及研究生阶段准备如何为这个方向积累能力。",
    },
    {
      id: "e8",
      category: "压力管理",
      question: "How do you deal with pressure?",
      subtitle: "你如何应对压力？",
      answer:
        "建议三步：识别压力来源、拆解任务、保持节奏。示例：When I feel stressed, I first identify the main reason and divide the task into smaller parts. Then I make a realistic plan and finish the most urgent part first. I also keep exercising or walking to stay calm. This method helps me recover focus quickly.",
    },
    {
      id: "e9",
      category: "兴趣爱好",
      question: "What do you usually do in your spare time?",
      subtitle: "你业余时间通常做什么？",
      answer:
        "不要只报菜名，要和个人成长挂钩。可以说：In my spare time, I usually read technical blogs, exercise, and sometimes watch documentaries. These activities help me relax and keep learning at the same time. For example, reading about new technologies often inspires me to think about my own projects.",
    },
    {
      id: "e14",
      category: "兴趣爱好",
      question: "How do your hobbies help your study or life?",
      subtitle: "扩展题：你的爱好对学习和生活有什么帮助？",
      answer:
        "这是由“业余时间做什么”延伸出的常见追问。可以把爱好和能力联系起来，例如运动帮助我减压并保持专注，阅读帮助我扩大视野，技术博客帮助我了解行业趋势。这样回答更完整，也更自然。",
    },
    {
      id: "e15",
      category: "书影音",
      question: "What is your favorite book or movie? Why?",
      subtitle: "你最喜欢的一本书或一部电影是什么？为什么？",
      answer:
        "这题来自文档，回答要避免只讲情节。建议结构：是什么、核心内容或主题、为什么影响你、它给你的启发。最好选自己真的熟悉的作品，并把原因落到成长、思考方式或价值观上。",
    },
    {
      id: "e10",
      category: "影响人物",
      question: "Who has influenced you the most in your life?",
      subtitle: "对你影响最大的人是谁？",
      answer:
        "回答重点是真实和具体。结构：人物是谁 + 影响了什么 + 一个例子。示例：The person who has influenced me the most is my mother/father/a teacher. He or she taught me to stay responsible and patient. When I faced setbacks in study, this attitude helped me continue improving instead of giving up.",
    },
    {
      id: "e16",
      category: "综合英语",
      question: "Why do you want to pursue postgraduate study instead of working right away?",
      subtitle: "扩展题：为什么你想继续读研，而不是直接工作？",
      answer:
        "这是由录取后规划、职业规划进一步延伸出的高频题。建议从三点回答：当前能力边界、读研能补什么、对长期发展的帮助。重点是说明你是经过思考后选择深造，而不是逃避就业。",
    },
  ],
  professional: [
    {
      id: "p1",
      category: "数据库",
      question: "什么是关系、关系模式和关系数据库？三者有什么区别？",
      subtitle: "文档原题，数据库基础概念题。",
      answer:
        "关系可以理解为一张二维表；关系模式是对关系结构的描述，包括属性名、数据类型、约束等；关系数据库是由多个有联系的关系组成的数据库集合。简单说，关系是数据实例，关系模式是结构定义，关系数据库是整体系统中的数据组织形式。",
    },
    {
      id: "p2",
      category: "数据库",
      question: "什么是 E-R 图？它由哪几个基本部分组成？",
      subtitle: "文档原题，适合数据库设计类问题。",
      answer:
        "E-R 图是数据库概念结构设计中常用的建模工具，用来描述现实世界中的实体及其联系。它的基本组成包括实体、属性和联系。实体表示客观对象，属性描述实体特征，联系表示实体之间的关系。",
    },
    {
      id: "p3",
      category: "软件工程",
      question: "软件维护分为哪几种？分别是什么意思？",
      subtitle: "文档原题，容易被忽略但很常考。",
      answer:
        "软件维护通常分为改正性维护、适应性维护、完善性维护和预防性维护。改正性维护是修复错误；适应性维护是适应环境变化；完善性维护是增强功能和性能；预防性维护是提前优化系统结构，降低未来出问题的风险。",
    },
    {
      id: "p4",
      category: "软件工程",
      question: "什么是模块化开发？这样做有什么好处？",
      subtitle: "文档原题，适合结合项目经验回答。",
      answer:
        "模块化开发是把一个复杂系统拆分为若干功能相对独立、接口清晰的模块分别设计和实现。这样做有利于降低系统复杂度、提高可维护性、便于团队分工协作，也更方便测试、复用和后续扩展。",
    },
    {
      id: "p5",
      category: "操作系统",
      question: "中断和异常有什么区别？",
      subtitle: "文档原题，操作系统和组成原理都常见。",
      answer:
        "中断通常由外部事件触发，例如 I/O 完成、时钟到时；异常通常由当前正在执行的指令引起，例如除零、越界、缺页等。两者都会打断当前程序流程并转入相应处理程序，但触发来源不同。",
    },
    {
      id: "p6",
      category: "计算机网络",
      question: "IP 地址和 MAC 地址有什么区别？ARP 协议的作用是什么？",
      subtitle: "文档原题整合版，网络基础高频题。",
      answer:
        "IP 地址是网络层地址，用于标识主机在网络中的逻辑位置；MAC 地址是数据链路层地址，用于标识网卡的物理地址。ARP 协议的作用是根据 IP 地址解析出对应的 MAC 地址，从而完成局域网内的数据帧传输。",
    },
    {
      id: "p7",
      category: "计算机组成原理",
      question: "逻辑地址、物理地址和相对地址有什么区别？",
      subtitle: "文档原题，地址概念题。",
      answer:
        "逻辑地址是程序运行时使用的地址，也常叫虚拟地址；物理地址是内存单元在主存中的实际地址；相对地址通常是相对于某个基址或段首地址的偏移量。程序执行时通常需要经过地址转换，才能把逻辑地址映射到物理地址。",
    },
    {
      id: "p8",
      category: "数据库",
      question: "事务的四个特性 ACID 是什么？",
      subtitle: "文档原题，数据库基础高频题。",
      answer:
        "ACID 指原子性、一致性、隔离性、持久性。原子性表示事务中的操作要么全部成功要么全部失败；一致性表示事务执行前后数据库要保持一致约束；隔离性表示并发事务之间互不干扰；持久性表示事务提交后的结果应该被永久保存。",
    },
    {
      id: "p9",
      category: "数据库",
      question: "什么是脏读、不可重复读和幻读？",
      subtitle: "文档原题，建议结合并发场景举例。",
      answer:
        "脏读是读取到了其他事务尚未提交的数据；不可重复读是同一事务两次读取同一条记录得到不同结果，通常是中途被其他事务修改；幻读是同一事务按条件两次查询，结果集行数发生变化，通常是其他事务插入或删除了满足条件的记录。",
    },
    {
      id: "p10",
      category: "数据库",
      question: "为什么数据库需要锁机制？常见锁有哪些？",
      subtitle: "文档原题，适合追问共享锁和排他锁。",
      answer:
        "数据库加锁是为了解决并发访问带来的数据不一致问题，保证事务隔离性。常见锁有共享锁和排他锁：共享锁允许多个事务同时读，排他锁会阻止其他事务读写相同资源。工程中还会涉及行锁、表锁、意向锁等不同粒度的锁。",
    },
    {
      id: "p11",
      category: "数据库",
      question: "什么是视图？视图的优点和局限是什么？",
      subtitle: "文档原题，建议补充哪些视图不能更新。",
      answer:
        "视图是基于一个或多个基本表定义出来的虚表，通常不直接存储数据。优点包括简化复杂查询、提高安全性、从不同角度展示数据、增强逻辑独立性。局限在于部分复杂视图不能更新，例如涉及分组、聚合、多表连接或去重的视图。",
    },
    {
      id: "p12",
      category: "数据库",
      question: "1NF、2NF、3NF 的定义是什么？为什么要做范式设计？",
      subtitle: "文档原题，关系数据库设计高频题。",
      answer:
        "1NF 要求属性不可再分；2NF 要求在 1NF 基础上消除非主属性对候选键的部分函数依赖；3NF 要求在 2NF 基础上消除非主属性对候选键的传递依赖。范式设计的目标是减少数据冗余、避免更新异常、提升数据一致性。",
    },
    {
      id: "p13",
      category: "数据库",
      question: "什么是数据库的三级模式结构和二级映像？它们如何保证数据独立性？",
      subtitle: "文档原题，偏理论但很经典。",
      answer:
        "三级模式结构包括外模式、模式和内模式，分别对应用户视图、全局逻辑结构和物理存储结构。二级映像指外模式/模式映像和模式/内模式映像。前者保证逻辑独立性，后者保证物理独立性，也就是上层应用尽量不受下层结构变化影响。",
    },
    {
      id: "p14",
      category: "软件工程",
      question: "黑盒测试和白盒测试的区别是什么？",
      subtitle: "文档原题，测试基础题。",
      answer:
        "黑盒测试从功能和输入输出角度验证软件是否符合需求，不关心内部实现；白盒测试关注程序内部逻辑与代码结构，例如语句覆盖、分支覆盖、路径覆盖。前者偏用户视角，后者偏开发视角，实际中通常结合使用。",
    },
    {
      id: "p15",
      category: "软件工程",
      question: "α 测试和 β 测试的区别是什么？",
      subtitle: "文档原题，容易和内测外测混淆。",
      answer:
        "α 测试通常由开发方或受控环境中的内部用户完成，目的是尽早发现问题；β 测试通常由真实用户在实际使用环境中进行，更接近正式发布前的验证。二者都用于改进产品质量，但参与者和环境不同。",
    },
    {
      id: "p16",
      category: "软件工程",
      question: "软件生命周期包括哪些阶段？需求分析阶段通常要做什么？",
      subtitle: "由文档两题整合而来。",
      answer:
        "软件生命周期一般包括可行性分析、需求分析、概要设计、详细设计、编码、测试、部署和维护。需求分析阶段需要明确功能需求、性能需求、约束条件和用户场景，并形成需求规格说明书等文档，为后续设计和实现提供依据。",
    },
    {
      id: "p17",
      category: "软件工程",
      question: "常见的软件工程模型有哪些？各有什么特点？",
      subtitle: "文档原题，适合答瀑布、原型、增量、螺旋、敏捷。",
      answer:
        "瀑布模型阶段清晰、文档规范，但对需求变更不够灵活；原型模型适合需求不明确场景；增量模型支持分阶段交付；螺旋模型强调风险分析，适合大型复杂项目；敏捷开发强调快速迭代、持续反馈和团队协作，适合需求变化较快的项目。",
    },
    {
      id: "p18",
      category: "操作系统",
      question: "什么是操作系统？操作系统的主要功能和四个特性是什么？",
      subtitle: "文档原题，建议从定义到功能完整回答。",
      answer:
        "操作系统是管理计算机硬件与软件资源、为用户和应用程序提供服务的系统软件。主要功能包括进程管理、存储管理、文件管理、设备管理和用户接口。常说的四个特性包括并发、共享、虚拟和异步。",
    },
    {
      id: "p19",
      category: "操作系统",
      question: "进程和线程的区别是什么？",
      subtitle: "文档原题，操作系统必考。",
      answer:
        "进程是资源分配的基本单位，线程是 CPU 调度的基本单位。一个进程可以包含多个线程，同一进程内线程共享代码段、数据段和打开的文件等资源，但拥有独立的栈和寄存器上下文。进程切换开销通常大于线程切换开销。",
    },
    {
      id: "p20",
      category: "操作系统",
      question: "什么是系统调用？系统调用和过程调用有什么区别？",
      subtitle: "文档原题，容易和普通函数调用混淆。",
      answer:
        "系统调用是用户程序向操作系统内核请求服务的接口，例如文件操作、进程控制、内存分配等。系统调用会发生用户态到内核态切换，而普通过程调用通常只在用户态程序内部执行，不涉及权限级别变化，因此开销更小。",
    },
    {
      id: "p21",
      category: "操作系统",
      question: "什么是临界区？解决临界区问题需要满足什么条件？",
      subtitle: "文档原题，适合继续追问信号量。",
      answer:
        "临界区是访问临界资源的那段代码。解决临界区问题通常要满足互斥、空闲让进、有限等待等基本要求，也就是同一时刻只能有一个进程进入临界区，同时不能让请求进程无限期等待。",
    },
    {
      id: "p22",
      category: "操作系统",
      question: "什么是死锁？死锁产生的必要条件有哪些？如何处理死锁？",
      subtitle: "文档原题整合版，回答更完整。",
      answer:
        "死锁是多个进程因争夺资源而相互等待、都无法继续推进的状态。产生死锁的四个必要条件是互斥、请求与保持、不剥夺、循环等待。处理方法主要有预防、避免、检测与解除，银行家算法属于死锁避免方法。",
    },
    {
      id: "p23",
      category: "操作系统",
      question: "页面置换算法有哪些？FIFO、LRU、OPT 有什么区别？",
      subtitle: "文档原题，内存管理常考。",
      answer:
        "FIFO 按进入内存先后淘汰页面，实现简单但可能出现 Belady 异常；LRU 淘汰最近最少使用页面，更符合局部性原理，但实现成本更高；OPT 理论上最优，淘汰未来最长时间不用的页面，但实际系统难以准确实现，常作为理论上界。",
    },
    {
      id: "p24",
      category: "操作系统",
      question: "进程间通信方式有哪些？同步和互斥分别是什么？",
      subtitle: "文档原题整合版。",
      answer:
        "常见进程间通信方式有管道、消息队列、共享内存、信号量、套接字等。同步强调多个进程之间按一定次序协作，互斥强调多个进程不能同时访问某一临界资源。共享内存速度快，但通常需要配合同步机制一起使用。",
    },
    {
      id: "p25",
      category: "数据结构",
      question: "什么是数据结构？数据的逻辑结构和存储结构分别是什么？",
      subtitle: "文档原题，适合用总括式开场。",
      answer:
        "数据结构是研究数据对象及其关系，以及在计算机中如何组织和操作这些数据的学科。逻辑结构描述数据元素之间的逻辑关系，如线性结构、树、图；存储结构描述数据在计算机中的实际存放方式，如顺序存储、链式存储、索引存储和散列存储。",
    },
    {
      id: "p26",
      category: "数据结构",
      question: "顺序表和链表有什么区别？",
      subtitle: "文档原题，线性表基础高频题。",
      answer:
        "顺序表使用连续存储空间，支持随机访问，查询效率高，但插入删除时往往需要移动大量元素；链表使用非连续存储，通过指针连接节点，插入删除更灵活，但随机访问效率低。查多改少更适合顺序表，频繁插删更适合链表。",
    },
    {
      id: "p27",
      category: "数据结构",
      question: "栈和队列的区别是什么？各自常见应用有哪些？",
      subtitle: "文档原题，建议把应用场景一起答出来。",
      answer:
        "栈是先进后出，常用于函数调用、表达式求值、括号匹配；队列是先进先出，常用于任务调度、缓冲区和广度优先遍历。它们都是受限线性表，但访问顺序和应用场景不同。",
    },
    {
      id: "p28",
      category: "数据结构",
      question: "快速排序的实现思想及时间复杂度是什么？",
      subtitle: "文档原题，排序算法高频题。",
      answer:
        "快速排序采用分治思想，选一个基准元素，把序列划分成左右两部分，然后递归排序。平均时间复杂度是 O(n log n)，最坏情况下可能退化为 O(n^2)。空间复杂度主要来自递归调用栈，平均为 O(log n)。快速排序通常是不稳定排序。",
    },
    {
      id: "p29",
      category: "数据结构",
      question: "什么是 KMP 算法？它相比朴素匹配的改进在哪里？",
      subtitle: "文档原题，字符串匹配经典题。",
      answer:
        "KMP 是字符串模式匹配算法，核心是利用已匹配信息构造 next 数组，在匹配失败时避免主串指针回退。相比朴素匹配算法，它减少了重复比较，时间复杂度可达到 O(n + m)，在长字符串匹配场景中更高效。",
    },
    {
      id: "p30",
      category: "数据结构",
      question: "B 树和 B+ 树有什么区别？",
      subtitle: "文档原题，也常和数据库索引关联。",
      answer:
        "B 树的关键字和数据可以同时出现在内部节点和叶子节点；B+ 树的数据通常只存储在叶子节点，内部节点主要起索引作用。B+ 树叶子节点通常还通过链表连接，更适合范围查询和磁盘存储，因此数据库索引中更常使用 B+ 树。",
    },
    {
      id: "p31",
      category: "计算机网络",
      question: "OSI 七层模型和 TCP/IP 模型分别是什么？",
      subtitle: "文档原题，网络体系结构基础题。",
      answer:
        "OSI 七层模型包括物理层、数据链路层、网络层、传输层、会话层、表示层、应用层；TCP/IP 模型通常分为网络接口层、网际层、传输层和应用层。TCP/IP 更贴近实际互联网实现，OSI 更适合作为理论参考框架。",
    },
    {
      id: "p32",
      category: "计算机网络",
      question: "TCP 和 UDP 的区别是什么？",
      subtitle: "文档原题，网络最常考题之一。",
      answer:
        "TCP 面向连接，提供可靠传输、按序到达、流量控制和拥塞控制；UDP 是无连接协议，不保证可靠传输，但开销小、时延低。TCP 更适合网页、文件传输等场景，UDP 更适合实时音视频、在线游戏、DNS 等场景。",
    },
    {
      id: "p33",
      category: "计算机网络",
      question: "请描述 TCP 三次握手和四次挥手的过程。",
      subtitle: "文档原题，建议按时序回答。",
      answer:
        "三次握手过程是客户端发送 SYN，服务器返回 SYN+ACK，客户端再返回 ACK，连接建立。四次挥手是主动关闭方发送 FIN，被动方回复 ACK，待其数据发送完成后再发送 FIN，最后主动关闭方回复 ACK。因为 TCP 是全双工，所以双方关闭连接通常需要分别确认。",
    },
    {
      id: "p34",
      category: "计算机网络",
      question: "流量控制和拥塞控制有什么区别？",
      subtitle: "文档原题，概念很像但对象不同。",
      answer:
        "流量控制关注接收方处理能力，避免发送方发送过快导致接收方来不及接收；拥塞控制关注整个网络的承载能力，避免过多分组注入网络造成拥塞和丢包。前者是端到端问题，后者更偏网络整体资源问题。",
    },
    {
      id: "p35",
      category: "计算机网络",
      question: "输入一个网址到获得页面，中间发生了什么？",
      subtitle: "文档原题，综合性很强。",
      answer:
        "可以从浏览器解析 URL、DNS 解析域名、建立 TCP 连接、HTTPS 的 TLS 握手、发送 HTTP 请求、服务器处理并返回响应、浏览器解析 HTML/CSS/JS、构建渲染树并绘制页面这几个步骤来回答。逻辑清楚比细节堆砌更重要。",
    },
    {
      id: "p36",
      category: "计算机网络",
      question: "HTTP、HTTPS、FTP 分别有什么特点？DNS 和 DHCP 的作用是什么？",
      subtitle: "文档原题合并版，适合分类作答。",
      answer:
        "HTTP 用于超文本传输，默认明文；HTTPS 在 HTTP 基础上加入 TLS 加密，更安全；FTP 用于文件传输。DNS 的作用是把域名解析成 IP 地址，DHCP 的作用是为主机动态分配 IP 地址及相关网络配置信息。",
    },
    {
      id: "p37",
      category: "计算机组成原理",
      question: "冯·诺依曼机的特点有哪些？什么是存储程序思想？",
      subtitle: "文档原题整合版，组成原理开门题。",
      answer:
        "冯·诺依曼体系结构的核心特点包括：计算机由运算器、控制器、存储器、输入设备和输出设备组成；程序和数据都以二进制形式存储在存储器中；按地址顺序取指并执行。存储程序思想就是把程序当作数据一样存入存储器，再由计算机自动逐条取出执行。",
    },
    {
      id: "p38",
      category: "计算机组成原理",
      question: "Cache 与主存的映射方式有哪些？写策略有哪些？",
      subtitle: "文档原题，容易被追问。",
      answer:
        "Cache 与主存常见映射方式有直接映射、全相联映射和组相联映射。写策略主要有写直达和写回：写直达是同时更新 Cache 和主存，一致性好但写开销大；写回是先只改 Cache，替换时再写回主存，效率更高但控制更复杂。",
    },
    {
      id: "p39",
      category: "计算机组成原理",
      question: "SRAM 和 DRAM 有什么区别？",
      subtitle: "文档原题，主存与 Cache 基础题。",
      answer:
        "SRAM 采用触发器存储信息，不需要刷新，速度快、成本高、容量较小，常用于 Cache；DRAM 采用电容存储信息，需要定期刷新，速度相对慢但容量大、成本低，常用于主存。两者的差异本质上是速度、成本和容量之间的权衡。",
    },
    {
      id: "p40",
      category: "计算机组成原理",
      question: "指令周期、机器周期、时钟周期分别是什么？",
      subtitle: "文档原题，容易混淆时间层级。",
      answer:
        "时钟周期是 CPU 最基本的时间单位；机器周期通常是完成一个基本操作所需的时间，往往由若干时钟周期组成；指令周期是执行一条指令所需的全部时间，通常由若干机器周期组成。三者是从小到大的层级关系。",
    },
    {
      id: "p41",
      category: "计算机组成原理",
      question: "什么是中断？中断响应优先级和中断处理优先级有什么区别？",
      subtitle: "文档原题，适合补充中断流程。",
      answer:
        "中断是 CPU 暂停当前程序执行，转去处理更紧急事件的一种机制。中断响应优先级决定多个中断请求同时到来时先响应谁；中断处理优先级决定在处理中断服务程序期间，是否允许被其他更高优先级中断打断。两者关注的阶段不同。",
    },
    {
      id: "p42",
      category: "前沿知识",
      question: "什么是人工智能？强人工智能和弱人工智能有什么区别？",
      subtitle: "文档原题，前沿知识基础题。",
      answer:
        "人工智能是研究如何让机器表现出类似人类智能行为的技术与学科。弱人工智能专注于特定任务，例如图像识别、语音识别和推荐系统；强人工智能则假设机器具备接近人类通用智能的理解、推理和自主意识，目前仍属于理论目标。",
    },
    {
      id: "p43",
      category: "前沿知识",
      question: "什么是机器学习？监督学习和无监督学习有什么区别？",
      subtitle: "文档原题，建议从数据标签角度讲。",
      answer:
        "机器学习是让计算机通过数据自动学习规律并完成预测或决策的方法。监督学习使用带标签的数据训练模型，典型任务有分类和回归；无监督学习使用无标签数据挖掘结构信息，典型任务有聚类和降维。二者主要区别在于训练数据是否带标签以及任务目标不同。",
    },
    {
      id: "p44",
      category: "前沿知识",
      question: "什么是深度学习？欠拟合和过拟合分别是什么意思？",
      subtitle: "文档原题整合版。",
      answer:
        "深度学习是以多层神经网络为核心的机器学习方法，擅长从大量数据中自动提取特征。欠拟合表示模型过于简单，无法学到数据中的有效规律；过拟合表示模型在训练集上表现很好，但泛化到新数据时表现变差。解决过拟合常用正则化、数据增强、提前停止等方法。",
    },
    {
      id: "p45",
      category: "前沿知识",
      question: "什么是云计算？常见的三种服务模式是什么？",
      subtitle: "文档原题，概念题但很实用。",
      answer:
        "云计算是通过网络按需提供计算、存储、网络等资源的服务模式。常见服务模式有 IaaS、PaaS、SaaS：IaaS 提供基础设施资源，PaaS 提供开发部署平台，SaaS 直接向用户提供可使用的软件服务。",
    },
  ],
  project: [
    {
      id: "pr1",
      category: "项目概述",
      question: "请你用 1 分钟介绍你的毕设 / 最重要的项目，重点说清楚背景、目标、技术路线和结果。",
      subtitle: "先整体讲清楚，再进入细节。项目阶段最怕一上来就堆技术名词。",
      answer:
        "推荐结构：1）项目要解决什么问题；2）你的角色和负责模块；3）为什么选当前技术栈；4）最终做出了什么效果，最好有指标；5）复盘。模板：我的项目是……，目标是解决……。我主要负责……模块，选择……技术是因为……。最终系统在……场景下达到了……效果，例如准确率/响应时间/并发量。这个项目中我最大的收获是……",
    },
    {
      id: "pr2",
      category: "技术选型",
      question: "你为什么选择现在这套技术方案？如果重新做一次，你会怎么优化？",
      subtitle: "考察选型依据和复盘能力。",
      answer:
        "高分答法要体现比较意识：先说需求约束，再说方案对比，再说优化方向。例如：当时需要兼顾开发效率和部署成本，所以我选择了……而没有选……。如果重做，我会优先优化……，例如引入缓存、异步处理、模块解耦、数据清洗流程或更严格的评测方案。不要答成“因为我熟悉”。",
    },
    {
      id: "pr3",
      category: "个人贡献",
      question: "这个项目中真正由你独立完成的部分有哪些？遇到的最难问题是什么？",
      subtitle: "非常重要，直接区分“做过”和“看过”。",
      answer:
        "建议分清边界：我独立负责了 A、B、C 三部分，其中难点是……。为了解决它，我先定位问题，再查资料或做实验，最后通过……方案解决。结尾最好给出量化结果，如性能提升、错误率下降、开发周期缩短等。如果是团队项目，一定要明确自己的贡献比例和接口边界。",
    },
    {
      id: "pr4",
      category: "系统设计",
      question: "请你描述一下系统的整体架构或核心模块之间的数据流。",
      subtitle: "适合画图辅助，但口头表达也要清晰。",
      answer:
        "推荐按“输入-处理-输出”讲：用户请求或原始数据先进入……模块，经过……处理后写入……，再由……模块完成展示/推理/反馈。若有前后端、数据库、模型服务、消息队列、缓存等模块，要说明它们之间的调用关系和存在理由。说架构时不要只报技术栈，要讲信息如何流动。",
    },
    {
      id: "pr5",
      category: "性能与评估",
      question: "你怎么证明这个项目是有效的？用了哪些指标或测试方法？",
      subtitle: "项目答题经常缺这一块。",
      answer:
        "回答时要落到可验证指标。系统类项目常用响应时间、吞吐量、并发量、资源占用；算法类项目常用准确率、召回率、F1、AUC 等；产品类项目可补用户体验和稳定性测试。若没有正式实验，也要说明你是如何对比优化前后效果的，体现工程意识。",
    },
    {
      id: "pr6",
      category: "风险处理",
      question: "如果项目规模继续扩大，最先会出现什么瓶颈？你打算怎么处理？",
      subtitle: "考察工程思维和前瞻性。",
      answer:
        "先指出可能瓶颈，例如数据库读写、模型推理延迟、并发连接数、内存占用、模块耦合过高。再给解决思路，例如缓存、读写分离、索引优化、服务拆分、异步队列、批处理、模型压缩、监控报警等。重点是让老师看到你知道系统不是“跑起来就结束”。",
    },
  ],
  random: [
    {
      id: "r1",
      category: "AI 热点",
      question: "你如何理解大模型、AIGC 在计算机领域的影响？",
      subtitle: "别只说“很火”，要从能力边界和应用落地谈。",
      answer:
        "可从三个层面回答：1）大模型提升了自然语言处理、多模态生成和代码辅助的能力；2）它正在改变软件开发、教育、内容生产等行业；3）同时也存在幻觉、成本、数据安全和可解释性问题。结尾可以补一句：我更关注如何把大模型和具体业务场景结合，而不是只停留在概念层面。",
    },
    {
      id: "r2",
      category: "AI 热点",
      question: "RAG、微调、Prompt Engineering 三者有什么区别？",
      subtitle: "这是近年复试里很容易加分的一题。",
      answer:
        "Prompt Engineering 主要通过设计提示词引导模型输出，不改变模型参数；RAG 是在生成前检索外部知识，再把检索结果提供给模型，提升事实性和时效性；微调则是通过额外数据训练模型参数，让模型更适应特定任务。三者适用场景不同：Prompt 成本最低，RAG 适合知识更新快的场景，微调适合稳定的垂直任务风格和能力塑造。",
    },
    {
      id: "r3",
      category: "AI 热点",
      question: "你怎么看待 AI 幻觉问题？有没有什么缓解思路？",
      subtitle: "要答成“问题 + 原因 + 方案”的结构。",
      answer:
        "AI 幻觉指模型输出看起来合理但事实不准确的内容。原因包括训练数据噪声、生成式目标本身不等于真实性，以及知识更新滞后。缓解方式可以说：引入 RAG、增加工具调用、使用更严格的评测和人工校验、对高风险场景加入规则约束和多轮验证。重点是承认问题存在，同时给出工程解决路径。",
    },
    {
      id: "r4",
      category: "本科经历",
      question: "请说一段你在本科项目或竞赛中最能体现成长的经历。",
      subtitle: "重点不是讲故事，而是讲变化。",
      answer:
        "建议采用 STAR：情境、任务、行动、结果。尤其要强调你原来不会什么，后来是怎么补起来的。例如：我在某次竞赛中负责……，起初卡在……，后来通过……解决，最终获得……结果。这次经历让我意识到……，也让我更想继续深造。回答里要有反思，不能只报奖项名。",
    },
    {
      id: "r5",
      category: "本科经历",
      question: "如果老师认为你的本科经历亮点不够，你会如何回应？",
      subtitle: "考察真实、抗压和自我认知。",
      answer:
        "不建议硬辩。可以坦诚承认平台或机会有限，但强调持续积累和成长轨迹。例如：我承认自己的经历没有特别耀眼的竞赛结果，但我在已有条件下尽量把课程、项目和实践做扎实。我更重视从每一次任务中提炼方法，也希望在研究生阶段进入更高强度的平台继续提升。",
    },
    {
      id: "r6",
      category: "科研兴趣",
      question: "读研期间如果让你在科研和工程之间做平衡，你会怎么做？",
      subtitle: "答案不要极端，老师通常更喜欢踏实的平衡观。",
      answer:
        "可回答：我认为科研和工程并不是割裂的。前期我会先补足理论基础和阅读能力，再通过项目把理论落到实践中。科研训练能提升问题抽象与分析能力，工程实践能帮助我验证想法、理解真实约束。我的目标是找到一个两者能够相互促进的方向。",
    },
    {
      id: "r7",
      category: "AI 热点",
      question: "你了解智能体 Agent 吗？它和普通问答式大模型有什么不同？",
      subtitle: "近两年较高频，适合体现前沿关注度。",
      answer:
        "可以这样答：普通问答式大模型通常是单轮或多轮文本生成，核心是根据上下文给出回答；Agent 更强调目标驱动、任务规划、工具调用和状态管理，能够把复杂任务拆解后分步执行。例如搜索资料、调用代码工具、读取文档、生成结果等。它的问题在于稳定性、成本和评估仍然不容易。",
    },
    {
      id: "r8",
      category: "综合素质",
      question: "如果你回答到一半突然卡住，你会如何处理？",
      subtitle: "用于观察临场应变和表达修复能力。",
      answer:
        "推荐答法：我会先稳定情绪，快速回到问题主线，必要时明确告诉老师“我从定义/背景/例子重新组织一下”。面试不是要求每一句都完美，而是看能否在压力下恢复结构。你也可以补一句：平时我会通过限时模拟训练自己在卡顿后快速重建表达。",
    },
  ],
};

const issueSolutions = {
  发音不稳: "每天 15 分钟跟读英文自我介绍和常见题，重点纠正重音、连读和停顿。",
  语法错误: "把高频回答固定成 8 到 10 个安全句型，先求稳定再扩展表达。",
  词汇单一: "围绕自我介绍、项目、规划三类主题各准备一套替换表达，避免反复使用简单词。",
  逻辑跳跃: "训练“结论先行 + 两点展开 + 简短收束”的口头结构，每题强制分 3 段回答。",
  回答太短: "每道题至少准备“观点 + 例子 + 结果/感受”三个层次，避免一句话结束。",
  模板感强: "在模板基础上补个人项目、课程、比赛细节，让回答更像自己的经历。",
  定义模糊: "高频专业题按“定义、特点、区别、例子”整理成口述卡片，每天滚动复述。",
  原理不清: "把原理类题拆成流程图或时序过程，先讲为什么，再讲怎么做。",
  对比不准: "对成对概念建立表格，例如进程/线程、TCP/UDP、黑盒/白盒，练习对照回答。",
  举例不足: "每个核心知识点至少绑定一个生活或工程场景，回答时主动加例子。",
  术语错误: "复试前集中纠正常见术语，如调度单位、资源分配单位、共享锁/排他锁等。",
  追问失守: "模拟追问时强制练“先承认边界，再说已知，再尝试推理”，避免完全沉默。",
  项目目标不清: "项目介绍固定成“背景-目标-方案-结果”四句框架，第一句必须先说问题。",
  技术选型弱: "准备 2 到 3 组替代方案对比，说明为何选它而不是别的方案。",
  个人贡献模糊: "把“我负责了什么、做到什么程度、结果如何”写成项目陈述主轴。",
  细节说不深: "围绕数据库设计、接口流程、模型训练、性能优化各准备一个可深入细节。",
  性能指标缺失: "补做结果量化，至少准备响应时间、准确率、吞吐量、资源占用中的 1 到 2 项。",
  复盘不足: "每个项目都要准备“如果重做一次我会怎么优化”的复盘句。",
  热点储备浅: "按大模型、RAG、Agent、数据安全四个主题各准备 3 个核心观点。",
  观点空泛: "热点题按“现象-影响-问题-我的看法”结构回答，避免只说趋势。",
  经历叙述散: "比赛和项目经历统一改成 STAR 结构，先结果后过程。",
  缺少反思: "每段经历结尾补一句“这件事让我认识到……”，把经历转成成长证据。",
  延展不足: "面对随机题练习主动延伸到专业兴趣、读研目标和项目能力。",
  应变较弱: "进行限时口述训练，刻意制造打断和追问，训练重组表达能力。",
};

const noteKeywordRules = [
  { keywords: ["卡壳", "停顿", "磕巴", "不流畅"], issue: "应变较弱" },
  { keywords: ["发音", "口音"], issue: "发音不稳" },
  { keywords: ["语法"], issue: "语法错误" },
  { keywords: ["模板", "背诵"], issue: "模板感强" },
  { keywords: ["定义不清", "概念不清"], issue: "定义模糊" },
  { keywords: ["原理", "流程没说清"], issue: "原理不清" },
  { keywords: ["对比不清", "区别不清"], issue: "对比不准" },
  { keywords: ["没有例子", "例子不足"], issue: "举例不足" },
  { keywords: ["项目贡献不清", "不像自己做的"], issue: "个人贡献模糊" },
  { keywords: ["技术选型", "不会解释为什么"], issue: "技术选型弱" },
  { keywords: ["指标", "量化"], issue: "性能指标缺失" },
  { keywords: ["热点不了解", "ai 不熟"], issue: "热点储备浅" },
  { keywords: ["空泛", "泛泛而谈"], issue: "观点空泛" },
  { keywords: ["没反思"], issue: "缺少反思" },
];

let appState = loadState();
let timerInterval = null;
let activeSpeechKey = null;
let activeAiRequestKey = null;
let activeDictationKey = null;
let activeRecognition = null;
let activeDictationTextarea = null;
let currentUser = readStoredUser();
let editingQuestionId = null;
let currentView = window.localStorage.getItem(VIEW_KEY) || "overviewView";

const stagesRoot = document.querySelector("#stagesRoot");
const statsRow = document.querySelector("#statsRow");
const overviewQuestionCards = document.querySelector("#overviewQuestionCards");
const overviewStageSummary = document.querySelector("#overviewStageSummary");
const overviewTips = document.querySelector("#overviewTips");
const reportOutput = document.querySelector("#reportOutput");
const timerDisplay = document.querySelector("#timerDisplay");
const timerStatus = document.querySelector("#timerStatus");
const timerGuide = document.querySelector("#timerGuide");
const weightTotal = document.querySelector("#weightTotal");
const weightedScore = document.querySelector("#weightedScore");
const weightHint = document.querySelector("#weightHint");
const printReportPreview = document.querySelector("#printReportPreview");
const aiBaseUrlInput = document.querySelector("#aiBaseUrl");
const aiModelInput = document.querySelector("#aiModel");
const aiApiKeyInput = document.querySelector("#aiApiKey");
const aiConfigStatus = document.querySelector("#aiConfigStatus");
const currentUserLabel = document.querySelector("#currentUserLabel");
const logoutBtn = document.querySelector("#logoutBtn");
const appNav = document.querySelector("#appNav");
const workspaceTitle = document.querySelector("#workspaceTitle");
const workspaceSubtitle = document.querySelector("#workspaceSubtitle");
const workspaceModeBadge = document.querySelector("#workspaceModeBadge");
const navQuestionBank = document.querySelector("#navQuestionBank");
const navUsers = document.querySelector("#navUsers");
const questionBankQuickEntry = document.querySelector("#questionBankQuickEntry");
const userQuickEntry = document.querySelector("#userQuickEntry");
const adminPanel = document.querySelector("#adminPanel");
const createUserForm = document.querySelector("#createUserForm");
const createUserMessage = document.querySelector("#createUserMessage");
const userList = document.querySelector("#userList");
const refreshUsersBtn = document.querySelector("#refreshUsersBtn");
const questionAdminPanel = document.querySelector("#questionAdminPanel");
const questionForm = document.querySelector("#questionForm");
const questionFormTitle = document.querySelector("#questionFormTitle");
const cancelQuestionEditBtn = document.querySelector("#cancelQuestionEditBtn");
const questionFormMessage = document.querySelector("#questionFormMessage");
const questionList = document.querySelector("#questionList");
const refreshQuestionsBtn = document.querySelector("#refreshQuestionsBtn");
const questionStage = document.querySelector("#questionStage");
const questionFilterStage = document.querySelector("#questionFilterStage");
const questionKeyword = document.querySelector("#questionKeyword");
const questionCategory = document.querySelector("#questionCategory");
const questionText = document.querySelector("#questionText");
const questionSubtitle = document.querySelector("#questionSubtitle");
const questionAnswer = document.querySelector("#questionAnswer");
const viewSections = [...document.querySelectorAll(".workspace-view")];
const actionGroups = [...document.querySelectorAll(".action-group")];

const viewMeta = {
  overviewView: {
    title: "系统总览",
    subtitle: "查看题库规模、账号状态和各分区快速入口。",
    badge: "总览模式",
  },
  interviewView: {
    title: "模拟面试",
    subtitle: "集中处理抽题、评分、现场追问和老师点评。",
    badge: "面试模式",
  },
  reportView: {
    title: "复试报告",
    subtitle: "独立查看、刷新、复制和导出面试报告。",
    badge: "报告模式",
  },
  aiConfigView: {
    title: "AI 配置",
    subtitle: "单独维护 AI 点评接口参数，避免和面试过程混在一起。",
    badge: "配置模式",
  },
  questionBankView: {
    title: "题库管理",
    subtitle: "按阶段和关键词维护题库，修改后抽题立即生效。",
    badge: "题库模式",
  },
  usersView: {
    title: "用户管理",
    subtitle: "创建账号、调整角色、重置密码和删除用户。",
    badge: "用户模式",
  },
};

logoutBtn?.addEventListener("click", () => {
  clearAuthAndRedirect();
});

appNav?.addEventListener("click", (event) => {
  const button = event.target.closest(".nav-link");
  if (!button) return;
  setActiveView(button.dataset.view);
});

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-jump-view]");
  if (!button) return;
  setActiveView(button.dataset.jumpView);
});

document.querySelector("#drawAllBtn").addEventListener("click", () => {
  drawAllQuestions();
  saveState();
  render();
});

document.querySelector("#generateReportBtn")?.addEventListener("click", () => {
  reportOutput.value = buildReport();
  saveState();
  setActiveView("reportView");
});

document.querySelector("#refreshReportBtn")?.addEventListener("click", () => {
  reportOutput.value = buildReport();
  saveState();
});

document.querySelector("#refreshReportInlineBtn")?.addEventListener("click", () => {
  reportOutput.value = buildReport();
  saveState();
});

document.querySelector("#copyReportBtn")?.addEventListener("click", async () => {
  const text = buildReport();
  reportOutput.value = text;
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    reportOutput.focus();
    reportOutput.select();
    document.execCommand("copy");
  }
  document.querySelector("#copyReportBtn").textContent = "已复制";
  window.setTimeout(() => {
    document.querySelector("#copyReportBtn").textContent = "复制报告";
  }, 1200);
  saveState();
});

document.querySelector("#downloadReportBtn")?.addEventListener("click", () => {
  const content = buildReport();
  reportOutput.value = content;
  const candidateName = appState.profile?.candidateName?.trim() || "未命名考生";
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${candidateName}-浙江师范大学复试模拟点评报告.md`;
  anchor.click();
  URL.revokeObjectURL(url);
  saveState();
});

document.querySelector("#printReportBtn")?.addEventListener("click", () => {
  const content = buildReport();
  reportOutput.value = content;
  printReportPreview.textContent = content;
  saveState();
  window.print();
});

document.querySelector("#startTimerBtn").addEventListener("click", startTimer);
document.querySelector("#pauseTimerBtn").addEventListener("click", pauseTimer);
document.querySelector("#resetTimerBtn").addEventListener("click", resetTimer);

[
  "candidateName",
  "candidateSchool",
  "candidateMajor",
  "candidateTarget",
].forEach((id) => {
  document.querySelector(`#${id}`).addEventListener("input", (event) => {
    appState.profile[id] = event.target.value;
    saveState();
    updateStats();
  });
});

[
  ["weightEnglish", "english"],
  ["weightProfessional", "professional"],
  ["weightProject", "project"],
  ["weightRandom", "random"],
].forEach(([elementId, key]) => {
  document.querySelector(`#${elementId}`).addEventListener("input", (event) => {
    const value = Number(event.target.value);
    appState.meta.weights[key] = Number.isFinite(value) && value >= 0 ? value : 0;
    saveState();
    updateStats();
  });
});

[
  ["aiBaseUrl", "baseUrl"],
  ["aiModel", "model"],
  ["aiApiKey", "apiKey"],
].forEach(([elementId, key]) => {
  document.querySelector(`#${elementId}`).addEventListener("input", (event) => {
    appState.meta.aiConfig[key] = event.target.value.trim();
    saveState();
    updateAiConfigStatus();
  });
});

createUserForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const username = document.querySelector("#newUsername").value.trim();
  const password = document.querySelector("#newPassword").value;
  const role = document.querySelector("#newRole").value;

  if (!username || !password) {
    createUserMessage.textContent = "请输入用户名和初始密码。";
    return;
  }

  createUserMessage.textContent = "创建中...";
  try {
    const result = await apiFetch("/api/users", {
      method: "POST",
      body: JSON.stringify({ username, password, role }),
    });
    createUserMessage.textContent = result.message || "用户创建成功。";
    createUserForm.reset();
    await refreshUserList();
  } catch (error) {
    createUserMessage.textContent = error.message;
  }
});

refreshUsersBtn?.addEventListener("click", async () => {
  await refreshUserList();
});

questionForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    stageId: questionStage.value,
    category: questionCategory.value.trim(),
    question: questionText.value.trim(),
    subtitle: questionSubtitle.value.trim(),
    answer: questionAnswer.value.trim(),
  };
  if (!payload.stageId || !payload.category || !payload.question || !payload.subtitle || !payload.answer) {
    questionFormMessage.textContent = "请把题目表单填写完整。";
    return;
  }
  questionFormMessage.textContent = editingQuestionId ? "更新中..." : "创建中...";
  try {
    const result = await apiFetch(
      editingQuestionId ? `/api/admin/questions/${editingQuestionId}` : "/api/admin/questions",
      {
        method: editingQuestionId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      },
    );
    questionFormMessage.textContent = result.message || "保存成功。";
    resetQuestionForm();
    await loadQuestionData();
    ensureAllStagesReady();
    render();
    await refreshQuestionList();
  } catch (error) {
    questionFormMessage.textContent = error.message;
  }
});

cancelQuestionEditBtn?.addEventListener("click", () => {
  resetQuestionForm();
});

refreshQuestionsBtn?.addEventListener("click", async () => {
  await refreshQuestionList();
});

questionFilterStage?.addEventListener("change", async () => {
  await refreshQuestionList();
});

questionKeyword?.addEventListener("input", async () => {
  await refreshQuestionList();
});

userList?.addEventListener("click", async (event) => {
  if (!event.target.classList.contains("reset-password-btn")) return;
  const userId = event.target.dataset.userId;
  const container = event.target.closest(".user-item");
  const input = container.querySelector(".reset-password-input");
  const nextPassword = input.value;
  if (!nextPassword) {
    window.alert("请先输入新密码。");
    return;
  }

  event.target.disabled = true;
  event.target.textContent = "更新中...";
  try {
    const result = await apiFetch(`/api/users/${userId}/password`, {
      method: "PUT",
      body: JSON.stringify({ password: nextPassword }),
    });
    input.value = "";
    window.alert(result.message || "密码更新成功。");
  } catch (error) {
    window.alert(error.message);
  } finally {
    event.target.disabled = false;
    event.target.textContent = "重置密码";
  }
});

questionList?.addEventListener("click", async (event) => {
  if (event.target.classList.contains("edit-question-btn")) {
    const item = event.target.closest(".question-item");
    editingQuestionId = item.dataset.id;
    questionStage.value = item.dataset.stageId;
    questionCategory.value = item.dataset.category;
    questionText.value = item.dataset.question;
    questionSubtitle.value = item.dataset.subtitle;
    questionAnswer.value = item.dataset.answer;
    questionFormTitle.textContent = "编辑题目";
    cancelQuestionEditBtn.hidden = false;
    questionFormMessage.textContent = "";
    questionForm.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  if (event.target.classList.contains("delete-question-btn")) {
    const item = event.target.closest(".question-item");
    const confirmed = window.confirm(`确认删除这道题吗？\n\n${item.dataset.question}`);
    if (!confirmed) return;
    event.target.disabled = true;
    event.target.textContent = "删除中...";
    try {
      const result = await apiFetch(`/api/admin/questions/${item.dataset.id}`, {
        method: "DELETE",
      });
      window.alert(result.message || "题目已删除。");
      await loadQuestionData();
      ensureAllStagesReady();
      render();
      await refreshQuestionList();
      if (editingQuestionId === item.dataset.id) {
        resetQuestionForm();
      }
    } catch (error) {
      window.alert(error.message);
    } finally {
      event.target.disabled = false;
      event.target.textContent = "删除";
    }
  }
});

userList?.addEventListener("change", async (event) => {
  if (!event.target.classList.contains("role-select")) return;
  const userId = event.target.dataset.userId;
  const role = event.target.value;
  try {
    const result = await apiFetch(`/api/users/${userId}/role`, {
      method: "PUT",
      body: JSON.stringify({ role }),
    });
    window.alert(result.message || "角色更新成功。");
    await refreshUserList();
  } catch (error) {
    window.alert(error.message);
    await refreshUserList();
  }
});

userList?.addEventListener("click", async (event) => {
  if (!event.target.classList.contains("delete-user-btn")) return;
  const userId = event.target.dataset.userId;
  const username = event.target.dataset.username;
  const confirmed = window.confirm(`确认删除用户 ${username} 吗？删除后无法恢复。`);
  if (!confirmed) return;
  event.target.disabled = true;
  event.target.textContent = "删除中...";
  try {
    const result = await apiFetch(`/api/users/${userId}`, {
      method: "DELETE",
    });
    window.alert(result.message || "用户已删除。");
    await refreshUserList();
  } catch (error) {
    window.alert(error.message);
  } finally {
    event.target.disabled = false;
    event.target.textContent = "删除用户";
  }
});

stagesRoot.addEventListener("input", (event) => {
  const card = event.target.closest(".question-card");
  if (!card) return;
  const { stageId, slotIndex } = card.dataset;
  const numericSlotIndex = Number(slotIndex);
  const record = ensureRecord(stageId, numericSlotIndex);

  if (event.target.classList.contains("score-input")) {
    record.score = Number(event.target.value);
    card.querySelector(".score-value").textContent = `${record.score} / 5`;
  }
  if (event.target.classList.contains("verdict-select")) {
    record.verdict = event.target.value;
  }
  if (event.target.classList.contains("teacher-input")) {
    record.teacherInput = event.target.value;
  }
  if (event.target.matches(".issue-tag input")) {
    record.issues = [...card.querySelectorAll(".issue-tag input:checked")].map((input) => input.value);
  }
  saveState();
  updateStats();
});

stagesRoot.addEventListener("click", async (event) => {
  const stageCard = event.target.closest(".stage-card");
  if (!stageCard) return;
  const stageId = stageCard.dataset.stageId;

  if (event.target.classList.contains("redraw-stage-btn")) {
    stopQuestionSpeech();
    stopVoiceInput();
    drawStage(stageId);
    saveState();
    render();
  }

  if (event.target.classList.contains("redraw-question-btn")) {
    const card = event.target.closest(".question-card");
    stopQuestionSpeech();
    stopVoiceInput();
    drawSingleQuestion(stageId, Number(card.dataset.slotIndex));
    saveState();
    render();
  }

  if (event.target.classList.contains("ai-enrich-btn")) {
    const card = event.target.closest(".question-card");
    const numericSlotIndex = Number(card.dataset.slotIndex);
    await enrichAiFeedback(stageId, numericSlotIndex, card);
    const record = ensureRecord(stageId, numericSlotIndex);
    card.querySelector(".ai-weaknesses").value = record.aiWeaknesses || "";
    card.querySelector(".ai-suggestions").value = record.aiSuggestions || "";
    saveState();
  }

  if (event.target.classList.contains("voice-input-btn")) {
    const card = event.target.closest(".question-card");
    const numericSlotIndex = Number(card.dataset.slotIndex);
    toggleVoiceInput(stageId, numericSlotIndex, card);
  }

  if (event.target.classList.contains("speak-question-btn")) {
    const card = event.target.closest(".question-card");
    const numericSlotIndex = Number(card.dataset.slotIndex);
    const question = getQuestion(stageId, ensureRecord(stageId, numericSlotIndex).questionId);
    toggleQuestionSpeech(stageId, numericSlotIndex, question.question);
    render();
  }
});

function createDefaultState() {
  const state = {
    profile: {
      candidateName: "",
      candidateSchool: "",
      candidateMajor: "",
      candidateTarget: "",
    },
    stages: {},
    report: "",
    meta: {
      weights: { ...DEFAULT_WEIGHTS },
      timer: {
        elapsedMs: 0,
      startedAt: null,
      running: false,
    },
      aiConfig: { ...DEFAULT_AI_CONFIG },
    },
  };
  stageConfigs.forEach((stage) => {
    state.stages[stage.id] = [];
  });
  return state;
}

function readStoredUser() {
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function getToken() {
  return window.localStorage.getItem(TOKEN_KEY) || "";
}

function clearAuthAndRedirect() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.location.href = "/";
}

async function apiFetch(url, options = {}) {
  const token = getToken();
  if (!token) {
    clearAuthAndRedirect();
    throw new Error("未登录。");
  }

  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
    Authorization: `Bearer ${token}`,
  };
  const response = await fetch(url, { ...options, headers });
  if (response.status === 401) {
    clearAuthAndRedirect();
    throw new Error("登录已过期，请重新登录。");
  }
  const isJson = (response.headers.get("content-type") || "").includes("application/json");
  const payload = isJson ? await response.json() : await response.text();
  if (!response.ok) {
    throw new Error(payload.message || "请求失败。");
  }
  return payload;
}

async function hydrateSession() {
  const token = getToken();
  if (!token) {
    clearAuthAndRedirect();
    return;
  }
  const result = await apiFetch("/api/auth/me");
  currentUser = result.user;
  window.localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
  updateSessionUi();
}

function updateSessionUi() {
  const canManage = Boolean(currentUser?.role === "admin" && currentUser?.canManageUsers);
  if (currentUserLabel) {
    currentUserLabel.textContent = currentUser
      ? `${currentUser.username} · ${currentUser.role === "admin" ? "管理员" : "普通用户"}`
      : "未登录";
  }
  if (navQuestionBank) {
    navQuestionBank.hidden = !canManage;
  }
  if (navUsers) {
    navUsers.hidden = !canManage;
  }
  if (questionBankQuickEntry) {
    questionBankQuickEntry.hidden = !canManage;
  }
  if (userQuickEntry) {
    userQuickEntry.hidden = !canManage;
  }
  if (adminPanel) {
    adminPanel.hidden = !canManage;
  }
  if (questionAdminPanel) {
    questionAdminPanel.hidden = !canManage;
  }
  if (!canManage && (currentView === "usersView" || currentView === "questionBankView")) {
    setActiveView("overviewView");
  }
}

async function loadQuestionData() {
  try {
    const result = await apiFetch("/api/questions");
    stageConfigs.splice(0, stageConfigs.length, ...result.stageConfigs);
    Object.keys(questionBanks).forEach((key) => delete questionBanks[key]);
    Object.assign(questionBanks, result.questionBanks);
    fillQuestionStageOptions();
    stageConfigs.forEach((stage) => {
      if (!appState.stages[stage.id]) {
        appState.stages[stage.id] = [];
      }
    });
  } catch (error) {
    window.alert(`题库加载失败，将先使用本地题库：${error.message}`);
  }
}

async function refreshUserList() {
  if (!(currentUser?.role === "admin" && currentUser?.canManageUsers) || !userList) return;
  userList.innerHTML = "<p class=\"user-meta\">加载中...</p>";
  try {
    const result = await apiFetch("/api/users");
    userList.innerHTML = result.users
      .map(
        (user) => `
          <article class="user-item">
            <div class="user-item-head">
              <strong>${user.username}</strong>
              <span class="badge category-badge">${user.role === "admin" ? "管理员" : "普通用户"}</span>
            </div>
            <p class="user-meta">创建时间：${new Date(user.createdAt).toLocaleString("zh-CN", { hour12: false })}</p>
            <div class="password-row">
              <select class="role-select" data-user-id="${user.id}">
                <option value="user" ${user.role === "user" ? "selected" : ""}>普通用户</option>
                <option value="admin" ${user.role === "admin" ? "selected" : ""}>管理员</option>
              </select>
              <button class="ghost-btn delete-user-btn" type="button" data-user-id="${user.id}" data-username="${user.username}">删除用户</button>
            </div>
            <div class="password-row">
              <input class="reset-password-input" type="password" placeholder="输入新密码后重置" />
              <button class="secondary-btn reset-password-btn" type="button" data-user-id="${user.id}">重置密码</button>
            </div>
          </article>
        `,
      )
      .join("");
  } catch (error) {
    userList.innerHTML = `<p class="user-meta">${error.message}</p>`;
  }
}

function fillQuestionStageOptions() {
  if (!questionStage) return;
  questionStage.innerHTML = stageConfigs
    .map((stage) => `<option value="${stage.id}">${stage.title}</option>`)
    .join("");
  if (questionFilterStage) {
    questionFilterStage.innerHTML = [
      `<option value="">全部阶段</option>`,
      ...stageConfigs.map((stage) => `<option value="${stage.id}">${stage.title}</option>`),
    ].join("");
  }
}

function resetQuestionForm() {
  editingQuestionId = null;
  questionForm?.reset();
  fillQuestionStageOptions();
  questionFormTitle.textContent = "新增题目";
  cancelQuestionEditBtn.hidden = true;
  questionFormMessage.textContent = "";
}

function ensureAllStagesReady() {
  stageConfigs.forEach((stage) => {
    if (!appState.stages[stage.id]) {
      appState.stages[stage.id] = [];
    }
    const validIds = new Set((questionBanks[stage.id] || []).map((item) => item.id));
    appState.stages[stage.id] = (appState.stages[stage.id] || []).filter((record) => validIds.has(record.questionId));
    if (!appState.stages[stage.id].length && (questionBanks[stage.id] || []).length) {
      drawStage(stage.id);
    }
  });
}

async function refreshQuestionList() {
  if (!(currentUser?.role === "admin" && currentUser?.canManageUsers) || !questionList) return;
  questionList.innerHTML = "<p class=\"user-meta\">加载中...</p>";
  try {
    const params = new URLSearchParams();
    if (questionFilterStage?.value) {
      params.set("stageId", questionFilterStage.value);
    }
    if (questionKeyword?.value.trim()) {
      params.set("keyword", questionKeyword.value.trim());
    }
    const result = await apiFetch(`/api/admin/questions${params.toString() ? `?${params.toString()}` : ""}`);
    questionList.innerHTML = result.questions
      .map(
        (item) => `
          <article
            class="question-item"
            data-id="${escapeHtml(item.id)}"
            data-stage-id="${escapeHtml(item.stageId)}"
            data-category="${escapeHtml(item.category)}"
            data-question="${escapeHtml(item.question)}"
            data-subtitle="${escapeHtml(item.subtitle)}"
            data-answer="${escapeHtml(item.answer)}"
          >
            <div class="user-item-head">
              <span class="badge category-badge">${escapeHtml(item.stageTitle)}</span>
              <span class="badge stage-badge">${escapeHtml(item.category)}</span>
            </div>
            <h4>${escapeHtml(item.question)}</h4>
            <p class="user-meta">${escapeHtml(item.subtitle)}</p>
            <p class="user-meta">${escapeHtml(item.answer.slice(0, 120))}${item.answer.length > 120 ? "..." : ""}</p>
            <div class="question-item-actions">
              <button class="secondary-btn edit-question-btn" type="button">编辑</button>
              <button class="ghost-btn delete-question-btn" type="button">删除</button>
            </div>
          </article>
        `,
      )
      .join("");
  } catch (error) {
    questionList.innerHTML = `<p class="user-meta">${escapeHtml(error.message)}</p>`;
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setActiveView(viewId) {
  if (!viewMeta[viewId]) {
    viewId = "overviewView";
  }
  if ((viewId === "usersView" || viewId === "questionBankView") && !(currentUser?.role === "admin" && currentUser?.canManageUsers)) {
    viewId = "overviewView";
  }
  currentView = viewId;
  window.localStorage.setItem(VIEW_KEY, currentView);
  viewSections.forEach((section) => {
    section.hidden = section.id !== currentView;
  });
  actionGroups.forEach((group) => {
    group.hidden = group.dataset.actionView !== currentView;
  });
  document.querySelectorAll(".nav-link").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === currentView);
  });
  const meta = viewMeta[currentView];
  if (workspaceTitle) {
    workspaceTitle.textContent = meta.title;
  }
  if (workspaceSubtitle) {
    workspaceSubtitle.textContent = meta.subtitle;
  }
  if (workspaceModeBadge) {
    workspaceModeBadge.textContent = meta.badge;
  }
  document.body.dataset.activeView = currentView;
}

function renderOverview() {
  if (!overviewQuestionCards || !overviewStageSummary || !overviewTips) return;

  const totalQuestionCount = Object.values(questionBanks).reduce((sum, items) => sum + items.length, 0);
  const professionalCount = questionBanks.professional?.length || 0;
  const englishCount = questionBanks.english?.length || 0;
  const aiReady = Boolean(appState.meta.aiConfig?.baseUrl && appState.meta.aiConfig?.apiKey && appState.meta.aiConfig?.model);

  overviewQuestionCards.innerHTML = [
    { label: "题库总量", value: `${totalQuestionCount} 题` },
    { label: "专业课题量", value: `${professionalCount} 题` },
    { label: "英语题量", value: `${englishCount} 题` },
    { label: "AI 状态", value: aiReady ? "已配置" : "未配置" },
    { label: "当前身份", value: currentUser?.role === "admin" ? "管理员" : "普通用户" },
    { label: "当前视图", value: viewMeta[currentView]?.title || "系统总览" },
  ]
    .map(
      (item) => `
        <article class="overview-mini-card">
          <p class="stat-label">${item.label}</p>
          <strong>${item.value}</strong>
        </article>
      `,
    )
    .join("");

  const overviewTotalQuestionCount = document.querySelector("#overviewTotalQuestionCount");
  if (overviewTotalQuestionCount) {
    overviewTotalQuestionCount.textContent = `${totalQuestionCount} 题`;
  }

  const bankProfessionalCount = document.querySelector("#bankProfessionalCount");
  if (bankProfessionalCount) {
    bankProfessionalCount.textContent = `${professionalCount} 题`;
  }

  overviewStageSummary.innerHTML = stageConfigs
    .map((stage) => {
      const count = questionBanks[stage.id]?.length || 0;
      return `
        <div class="overview-stage-item">
          <span>${stage.title}</span>
          <span>${count} 题</span>
        </div>
      `;
    })
    .join("");

  overviewTips.innerHTML = [
    { title: "总览首页", detail: "适合先检查题库规模、登录身份和 AI 配置状态。" },
    { title: "模拟面试", detail: "进入后可以继续使用原有抽题、评分、AI 点评和语音输入。" },
    { title: "题库管理", detail: `当前专业课已扩到约 ${professionalCount} 题，管理员可继续按阶段增删改。` },
    { title: "报告导出", detail: "生成报告后可复制、下载或直接打印为 PDF。" },
  ]
    .filter((item) => item.title !== "题库管理" || currentUser?.role === "admin")
    .map(
      (item) => `
        <div class="tip-item">
          <span>${item.title}</span>
          <span>${item.detail}</span>
        </div>
      `,
    )
    .join("");
}

function loadState() {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return createDefaultState();
  }

  try {
    const parsed = JSON.parse(raw);
    parsed.stages = parsed.stages || {};
    parsed.meta = parsed.meta || {};
    parsed.meta.weights = { ...DEFAULT_WEIGHTS, ...(parsed.meta.weights || {}) };
    parsed.meta.timer = {
      elapsedMs: Number(parsed.meta.timer?.elapsedMs || 0),
      startedAt: parsed.meta.timer?.startedAt || null,
      running: Boolean(parsed.meta.timer?.running),
    };
    parsed.meta.aiConfig = { ...DEFAULT_AI_CONFIG, ...(parsed.meta.aiConfig || {}) };
    parsed.profile = { ...createDefaultState().profile, ...(parsed.profile || {}) };
    stageConfigs.forEach((stage) => {
      parsed.stages[stage.id] = (parsed.stages[stage.id] || []).map((record) => normalizeRecord(record));
    });
    return parsed;
  } catch (error) {
    console.error(error);
    return createDefaultState();
  }
}

function saveState() {
  appState.report = reportOutput.value;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
}

function pickUniqueQuestions(pool, count, excludeIds = []) {
  const available = pool.filter((item) => !excludeIds.includes(item.id));
  const shuffled = [...available].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

function ensureRecord(stageId, slotIndex) {
  if (!appState.stages[stageId][slotIndex]) {
    appState.stages[stageId][slotIndex] = buildQuestionRecord(stageId, questionBanks[stageId][0]);
  }
  return appState.stages[stageId][slotIndex];
}

function buildQuestionRecord(stageId, question) {
  return {
    questionId: question.id,
    score: 3,
    verdict: "中规中矩",
    issues: [],
    teacherInput: "",
    aiWeaknesses: "",
    aiSuggestions: "",
  };
}

function normalizeRecord(record) {
  const normalized = { ...record };
  if (!normalized.teacherInput) {
    normalized.teacherInput = [normalized.answerNotes, normalized.followupNotes, normalized.coachingNotes]
      .filter(Boolean)
      .join("\n");
  }
  normalized.issues = normalized.issues || [];
  normalized.aiWeaknesses = normalized.aiWeaknesses || "";
  normalized.aiSuggestions = normalized.aiSuggestions || "";
  normalized.score = Number(normalized.score || 3);
  normalized.verdict = normalized.verdict || "中规中矩";
  return normalized;
}

function drawAllQuestions() {
  stageConfigs.forEach((stage) => drawStage(stage.id));
}

function drawStage(stageId) {
  const stageConfig = stageConfigs.find((stage) => stage.id === stageId);
  const selected = pickUniqueQuestions(questionBanks[stageId], stageConfig.count);
  appState.stages[stageId] = selected.map((question) => buildQuestionRecord(stageId, question));
}

function drawSingleQuestion(stageId, slotIndex) {
  const currentStage = appState.stages[stageId] || [];
  const currentIds = currentStage.map((item, index) => (index === slotIndex ? null : item.questionId)).filter(Boolean);
  const [question] = pickUniqueQuestions(questionBanks[stageId], 1, currentIds);
  if (!question) return;
  currentStage[slotIndex] = buildQuestionRecord(stageId, question);
  appState.stages[stageId] = currentStage;
}

function getQuestion(stageId, questionId) {
  return questionBanks[stageId].find((item) => item.id === questionId);
}

function render() {
  fillControls();
  renderStages();
  updateStats();
  renderOverview();
  setActiveView(currentView);
  syncTimerUI();
  if (!reportOutput.value) {
    reportOutput.value = buildReport();
  }
}

function fillControls() {
  document.querySelector("#candidateName").value = appState.profile.candidateName || "";
  document.querySelector("#candidateSchool").value = appState.profile.candidateSchool || "";
  document.querySelector("#candidateMajor").value = appState.profile.candidateMajor || "";
  document.querySelector("#candidateTarget").value = appState.profile.candidateTarget || "";
  document.querySelector("#weightEnglish").value = String(appState.meta.weights.english ?? DEFAULT_WEIGHTS.english);
  document.querySelector("#weightProfessional").value = String(appState.meta.weights.professional ?? DEFAULT_WEIGHTS.professional);
  document.querySelector("#weightProject").value = String(appState.meta.weights.project ?? DEFAULT_WEIGHTS.project);
  document.querySelector("#weightRandom").value = String(appState.meta.weights.random ?? DEFAULT_WEIGHTS.random);
  aiBaseUrlInput.value = appState.meta.aiConfig.baseUrl || "";
  aiModelInput.value = appState.meta.aiConfig.model || "";
  aiApiKeyInput.value = appState.meta.aiConfig.apiKey || "";
  reportOutput.value = appState.report || "";
  updateAiConfigStatus();
}

function renderStages() {
  const stageTemplate = document.querySelector("#stageTemplate");
  const questionTemplate = document.querySelector("#questionTemplate");
  stagesRoot.innerHTML = "";

  stageConfigs.forEach((stage) => {
    const stageNode = stageTemplate.content.firstElementChild.cloneNode(true);
    stageNode.dataset.stageId = stage.id;
    stageNode.querySelector(".stage-index").textContent = stage.index;
    stageNode.querySelector("h3").textContent = stage.title;
    stageNode.querySelector(".stage-description").textContent = stage.description;

    const questionsGrid = stageNode.querySelector(".questions-grid");
    const records = appState.stages[stage.id];
    if (!records.length) {
      drawStage(stage.id);
    }

    appState.stages[stage.id].forEach((record, slotIndex) => {
      const question = getQuestion(stage.id, record.questionId);
      const questionNode = questionTemplate.content.firstElementChild.cloneNode(true);
      questionNode.dataset.stageId = stage.id;
      questionNode.dataset.slotIndex = String(slotIndex);
      questionNode.querySelector(".stage-badge").textContent = `Q${slotIndex + 1}`;
      questionNode.querySelector(".category-badge").textContent = question.category;
      questionNode.querySelector(".question-title").textContent = question.question;
      questionNode.querySelector(".question-subtitle").textContent = question.subtitle;
      questionNode.querySelector(".answer-content").textContent = question.answer;
      const speakButton = questionNode.querySelector(".speak-question-btn");
      const speechKey = `${stage.id}-${slotIndex}`;
      speakButton.dataset.speechKey = speechKey;
      if (stage.id === "english") {
        speakButton.hidden = false;
        speakButton.textContent = activeSpeechKey === speechKey ? "停止朗读" : "朗读题目";
      }

      const scoreInput = questionNode.querySelector(".score-input");
      scoreInput.value = String(record.score);
      questionNode.querySelector(".score-value").textContent = `${record.score} / 5`;
      questionNode.querySelector(".verdict-select").value = record.verdict;
      questionNode.querySelector(".teacher-input").value = getTeacherInput(record);
      questionNode.querySelector(".ai-weaknesses").value = record.aiWeaknesses || "";
      questionNode.querySelector(".ai-suggestions").value = record.aiSuggestions || "";
      const enrichButton = questionNode.querySelector(".ai-enrich-btn");
      const voiceButton = questionNode.querySelector(".voice-input-btn");
      const voiceStatus = questionNode.querySelector(".voice-status");
      const requestKey = `${stage.id}-${slotIndex}`;
      if (activeAiRequestKey === requestKey) {
        enrichButton.textContent = "整理中...";
        enrichButton.disabled = true;
      }
      if (activeDictationKey === requestKey) {
        voiceButton.textContent = "停止录音";
        voiceStatus.textContent = "正在语音输入...";
        voiceStatus.classList.add("recording");
      }

      const issueBox = questionNode.querySelector(".issue-tags");
      stage.issueTags.forEach((issue) => {
        const tag = document.createElement("label");
        tag.className = "issue-tag";
        const checked = record.issues.includes(issue) ? "checked" : "";
        tag.innerHTML = `
          <input type="checkbox" value="${issue}" ${checked} />
          <span>${issue}</span>
        `;
        issueBox.appendChild(tag);
      });

      questionsGrid.appendChild(questionNode);
    });

    stagesRoot.appendChild(stageNode);
  });
}

function updateStats() {
  const allRecords = stageConfigs.flatMap((stage) => (appState.stages[stage.id] || []).map((record) => ({ stage, record })));
  const totalQuestions = allRecords.length;
  const averageScore =
    totalQuestions > 0
      ? (allRecords.reduce((sum, item) => sum + Number(item.record.score || 0), 0) / totalQuestions).toFixed(1)
      : "0.0";
  const issueCount = allRecords.reduce((sum, item) => sum + item.record.issues.length, 0);
  const dangerousCount = allRecords.filter((item) => item.record.verdict === "危险").length;
  const weighted = computeWeightedScore();

  const cards = [
    { label: "当前考生", value: appState.profile.candidateName?.trim() || "未填写" },
    { label: "已评题目", value: `${totalQuestions} 题` },
    { label: "平均得分", value: `${averageScore} / 5` },
    { label: "加权总分", value: `${weighted.score.toFixed(1)} / 100` },
    { label: "危险项 / 问题标签", value: `${dangerousCount} / ${issueCount}` },
  ];

  statsRow.innerHTML = cards
    .map(
      (card) => `
        <article class="stat-card">
          <p class="stat-label">${card.label}</p>
          <p class="stat-value">${card.value}</p>
        </article>
      `,
    )
    .join("");

  weightTotal.textContent = String(weighted.totalWeight);
  weightedScore.textContent = `${weighted.score.toFixed(1)} / 100`;
  weightHint.textContent = weighted.totalWeight === 100 ? "当前权重正常" : `当前合计 ${weighted.totalWeight}，系统已自动归一化`;
}

function gatherIssues(record) {
  const detected = new Set(record.issues);
  const combinedNotes = getTeacherInput(record);
  noteKeywordRules.forEach((rule) => {
    if (rule.keywords.some((keyword) => combinedNotes.includes(keyword))) {
      detected.add(rule.issue);
    }
  });
  if (record.score <= 2 && record.verdict === "危险") {
    detected.add("应变较弱");
  }
  return [...detected];
}

function getTeacherInput(record) {
  return (record.teacherInput || [record.answerNotes, record.followupNotes, record.coachingNotes].filter(Boolean).join("\n")).trim();
}

function updateAiConfigStatus() {
  const config = appState.meta.aiConfig || DEFAULT_AI_CONFIG;
  const ready = Boolean(config.baseUrl && config.apiKey && config.model);
  aiConfigStatus.textContent = ready ? "已配置" : "未配置";
}

function getStageGuidance(stageId) {
  if (stageId === "english") {
    return {
      weakness: "当前英语题主要问题集中在表达稳定性、句式组织和回答展开度。",
      suggestion: "考前优先把英文回答固定成 3 段结构：先结论，再补一条经历，最后收束到报考动机或个人成长。",
    };
  }
  if (stageId === "professional") {
    return {
      weakness: "当前专业课答题更像零散回忆，定义、原理、对比和例子之间还没有形成稳定结构。",
      suggestion: "专业课建议统一按“先定义、再原理、再区别、最后举例”作答，确保老师一追问也能接住。",
    };
  }
  if (stageId === "project") {
    return {
      weakness: "当前项目题的问题主要在项目叙述不够工程化，个人贡献和技术判断还需要说得更实。",
      suggestion: "项目题固定成“做什么、为什么这么做、你负责什么、效果如何、还能怎么优化”五句框架。",
    };
  }
  return {
    weakness: "当前随机问答的问题主要在观点组织和临场延展，容易出现有想法但说不成体系。",
    suggestion: "随机题建议按“观点、原因、例子、态度”四步回答，避免一上来就空泛表态。",
  };
}

function buildAiFeedback(stageId, question, record) {
  const issues = gatherIssues(record);
  const stageGuide = getStageGuidance(stageId);
  const teacherInput = getTeacherInput(record);

  const weaknessParts = [];
  const suggestionParts = [];

  if (record.score <= 2 || record.verdict === "危险") {
    weaknessParts.push("这道题已经暴露出明显失分风险，回答稳定性和追问承接能力都不够。");
    suggestionParts.push("考前不要再追求扩展，先把这类题练到能稳定答满核心三点。");
  } else if (record.score === 3) {
    weaknessParts.push("这道题基础还能答，但上限不高，老师一追问就容易出现深度不足。");
  } else if (record.score >= 4) {
    weaknessParts.push("这道题整体可用，但仍有继续压缩表达、提升完成度的空间。");
  }

  if (issues.length) {
    weaknessParts.push(`从你的记录看，主要短板集中在：${issues.join("、")}。`);
    issues.slice(0, 3).forEach((issue) => {
      suggestionParts.push(issueSolutions[issue] || `建议针对“${issue}”单独做高频模拟。`);
    });
  } else if (teacherInput) {
    weaknessParts.push(stageGuide.weakness);
    suggestionParts.push(stageGuide.suggestion);
  } else {
    weaknessParts.push("当前记录还比较少，AI 无法进一步细化短板，建议至少补一句现场表现。");
    suggestionParts.push("先补录这道题的核心表现和卡住点，再点一次“更新补全”，建议会更具体。");
  }

  if (teacherInput) {
    weaknessParts.push(`结合老师输入，这道题的现场观察为：${teacherInput}`);
    suggestionParts.push(`建议优先围绕你指出的问题逐条修正，不要再分散补太多新内容。`);
  }

  if (!issues.includes("回答太短") && stageId === "english" && record.score <= 3) {
    suggestionParts.push("英语题回答尽量控制在 3 句到 5 句，不要一句话结束。");
  }
  if (stageId === "professional" && record.score <= 3) {
    suggestionParts.push("专业课高频题建议今天就开始口述复盘，至少把定义和区别说顺。");
  }
  if (stageId === "project" && record.score <= 3) {
    suggestionParts.push("项目题重点补个人贡献和结果指标，不要只讲用了什么技术。");
  }
  if (stageId === "random" && record.score <= 3) {
    suggestionParts.push("随机题尽量先亮观点，再补一个具体例子，避免来回绕。");
  }

  return {
    weaknesses: dedupeSentences(weaknessParts).join(" "),
    suggestions: dedupeSentences(suggestionParts).join(" "),
  };
}

function dedupeSentences(items) {
  const seen = new Set();
  return items
    .map((item) => item.trim())
    .filter(Boolean)
    .filter((item) => {
      if (seen.has(item)) return false;
      seen.add(item);
      return true;
    });
}

function refreshAiFeedback(stageId, slotIndex) {
  const record = ensureRecord(stageId, slotIndex);
  const question = getQuestion(stageId, record.questionId);
  const result = buildAiFeedback(stageId, question, record);
  record.aiWeaknesses = result.weaknesses;
  record.aiSuggestions = result.suggestions;
}

async function enrichAiFeedback(stageId, slotIndex, card) {
  const requestKey = `${stageId}-${slotIndex}`;
  const record = ensureRecord(stageId, slotIndex);
  const question = getQuestion(stageId, record.questionId);
  const teacherInput = getTeacherInput(record);

  if (!teacherInput) {
    window.alert("请先输入老师点评或语音录入内容，再让 AI 整理。");
    return;
  }

  const config = appState.meta.aiConfig || DEFAULT_AI_CONFIG;
  if (!config.baseUrl || !config.apiKey || !config.model) {
    window.alert("请先在上方填写 Base URL、API Key 和 Model。");
    return;
  }

  activeAiRequestKey = requestKey;
  render();
  try {
    const result = await requestAiReview({
      stageId,
      question,
      record,
      teacherInput,
      config,
    });
    record.aiWeaknesses = result.weaknesses;
    record.aiSuggestions = result.suggestions;
  } catch (error) {
    console.error(error);
    refreshAiFeedback(stageId, slotIndex);
    window.alert(`AI 整理失败：${error.message}`);
  } finally {
    activeAiRequestKey = null;
    render();
  }
}

async function requestAiReview({ stageId, question, record, teacherInput, config }) {
  const endpoint = resolveChatEndpoint(config.baseUrl);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.3,
      messages: [
        {
          role: "system",
          content:
            "你是复试老师的点评整理助手。你的任务是根据老师输入，提炼学生当前回答的核心问题，并给出可执行的改进建议。输出必须是 JSON，对象中只允许有 weaknesses 和 suggestions 两个字符串字段。weakenesses 写成 2-4 句、聚焦问题本质；suggestions 写成 2-4 句、聚焦可执行方案。不要复述题目，不要输出 markdown，不要写额外说明。",
        },
        {
          role: "user",
          content: [
            `题目阶段：${stageId}`,
            `题目类别：${question.category}`,
            `题目内容：${question.question}`,
            `题目说明：${question.subtitle}`,
            `评分：${record.score} / 5`,
            `表现判断：${record.verdict}`,
            `已勾选问题标签：${gatherIssues(record).join("、") || "无"}`,
            "老师原始输入：",
            teacherInput,
            "",
            "请只根据这些内容，整理成更清晰的“问题总结”和“解决方案”。",
          ].join("\n"),
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`接口返回 ${response.status}：${errorText.slice(0, 300)}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("接口未返回可用内容。");
  }
  const parsed = parseAiJson(content);
  return {
    weaknesses: parsed.weaknesses?.trim() || "AI 未能生成明确问题总结。",
    suggestions: parsed.suggestions?.trim() || "AI 未能生成明确解决方案。",
  };
}

function resolveChatEndpoint(baseUrl) {
  const normalized = baseUrl.trim().replace(/\/+$/, "");
  if (normalized.endsWith("/chat/completions")) {
    return normalized;
  }
  if (normalized.endsWith("/v1")) {
    return `${normalized}/chat/completions`;
  }
  return `${normalized}/chat/completions`;
}

function parseAiJson(content) {
  try {
    return JSON.parse(content);
  } catch (error) {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    throw new Error("AI 返回内容不是合法 JSON。");
  }
}

function getSpeechRecognitionCtor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function toggleVoiceInput(stageId, slotIndex, card) {
  const recognitionCtor = getSpeechRecognitionCtor();
  if (!recognitionCtor) {
    window.alert("当前浏览器不支持语音输入，建议使用最新版 Chrome。");
    return;
  }

  const requestKey = `${stageId}-${slotIndex}`;
  if (activeDictationKey === requestKey && activeRecognition) {
    stopVoiceInput();
    return;
  }

  stopVoiceInput();
  const textarea = card.querySelector(".teacher-input");
  const recognition = new recognitionCtor();
  recognition.lang = "zh-CN";
  recognition.interimResults = true;
  recognition.continuous = true;

  const originalValue = textarea.value.trim();
  activeDictationKey = requestKey;
  activeRecognition = recognition;
  activeDictationTextarea = textarea;
  render();

  recognition.onresult = (event) => {
    const transcript = Array.from(event.results)
      .map((result) => result[0]?.transcript || "")
      .join("")
      .trim();
    textarea.value = originalValue ? `${originalValue}\n${transcript}` : transcript;
    const record = ensureRecord(stageId, slotIndex);
    record.teacherInput = textarea.value;
    saveState();
  };
  recognition.onerror = () => {
    stopVoiceInput();
    render();
  };
  recognition.onend = () => {
    stopVoiceInput();
    render();
  };
  recognition.start();
}

function stopVoiceInput() {
  if (activeRecognition) {
    activeRecognition.onend = null;
    activeRecognition.onerror = null;
    activeRecognition.stop();
  }
  activeRecognition = null;
  activeDictationKey = null;
  activeDictationTextarea = null;
}

function toggleQuestionSpeech(stageId, slotIndex, text) {
  const speechKey = `${stageId}-${slotIndex}`;
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    window.alert("当前浏览器不支持语音朗读。建议使用 Chrome 或 Safari 打开页面。");
    return;
  }

  if (activeSpeechKey === speechKey && window.speechSynthesis.speaking) {
    stopQuestionSpeech();
    return;
  }

  stopQuestionSpeech();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.92;
  utterance.pitch = 1;
  utterance.voice = pickEnglishVoice();
  utterance.onend = () => {
    activeSpeechKey = null;
    render();
  };
  utterance.onerror = () => {
    activeSpeechKey = null;
    render();
  };

  activeSpeechKey = speechKey;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

function stopQuestionSpeech() {
  activeSpeechKey = null;
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function pickEnglishVoice() {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => /en[-_](US|GB|AU)/i.test(voice.lang)) ||
    voices.find((voice) => /^en/i.test(voice.lang)) ||
    null
  );
}

function buildReport() {
  const date = new Date();
  const weighted = computeWeightedScore();
  const timerMinutes = Math.round(getCurrentElapsedMs() / 60000);
  const header = [
    "# 浙江师范大学计算机复试模拟点评报告",
    "",
    `- 生成时间：${date.toLocaleString("zh-CN", { hour12: false })}`,
    `- 考生姓名：${appState.profile.candidateName?.trim() || "未填写"}`,
    `- 本科院校：${appState.profile.candidateSchool?.trim() || "未填写"}`,
    `- 本科专业：${appState.profile.candidateMajor?.trim() || "未填写"}`,
    `- 报考方向：${appState.profile.candidateTarget?.trim() || "未填写"}`,
    `- 本轮用时：${formatDuration(getCurrentElapsedMs())}${timerMinutes ? `（约 ${timerMinutes} 分钟）` : ""}`,
    `- 加权总分：${weighted.score.toFixed(1)} / 100`,
    `- 阶段权重：英语 ${appState.meta.weights.english} / 专业课 ${appState.meta.weights.professional} / 毕设 ${appState.meta.weights.project} / 随机问答 ${appState.meta.weights.random}`,
    "",
  ];

  const stageBlocks = [];
  const allIssues = [];
  const strengths = [];
  const weakQuestions = [];
  let totalScore = 0;
  let totalCount = 0;

  stageConfigs.forEach((stage) => {
    const records = appState.stages[stage.id] || [];
    const lines = [`## ${stage.title}`, ""];
    let stageScore = 0;

    records.forEach((record, index) => {
      const question = getQuestion(stage.id, record.questionId);
      const detectedIssues = gatherIssues(record);
      allIssues.push(...detectedIssues);
      totalScore += Number(record.score || 0);
      totalCount += 1;
      stageScore += Number(record.score || 0);

      if (record.score >= 4 && record.verdict !== "危险") {
        strengths.push(
          `${stage.title} 第 ${index + 1} 题《${question.question}》表现较好，${
            getTeacherInput(record) || "整体较稳，结构和表达完成度都不错。"
          }`,
        );
      }

      if (record.score <= 3 || detectedIssues.length > 0 || record.verdict === "危险") {
        weakQuestions.push({
          stage: stage.title,
          question: question.question,
          score: record.score,
          issues: detectedIssues,
          notes: getTeacherInput(record) || "现场记录较少，建议补充。"
        });
      }

      lines.push(`### Q${index + 1}. ${question.question}`);
      lines.push(`- 分类：${question.category}`);
      lines.push(`- 评分：${record.score} / 5`);
      lines.push(`- 判断：${record.verdict}`);
      lines.push(`- 问题标签：${detectedIssues.length ? detectedIssues.join("、") : "暂无明显标签"}`);
      lines.push(`- 老师输入：${getTeacherInput(record) || "未记录"}`);
      lines.push(`- AI 生成问题：${record.aiWeaknesses || "未生成"}`);
      lines.push(`- AI 生成解决建议：${record.aiSuggestions || "未生成"}`);
      lines.push("");
    });

    const stageAverage = records.length ? (stageScore / records.length).toFixed(1) : "0.0";
    lines.splice(1, 0, `- 阶段均分：${stageAverage} / 5`, `- 阶段权重：${appState.meta.weights[stage.id] ?? 0}`, "");
    stageBlocks.push(lines.join("\n"));
  });

  const mergedIssues = summarizeIssues(allIssues);
  const overallAverage = totalCount ? (totalScore / totalCount).toFixed(1) : "0.0";
  const overallLevel = overallAverage >= 4.2 ? "表现较强，具备较好的复试通过竞争力。" : overallAverage >= 3.4 ? "基础中等偏上，但仍有明显补强空间。" : "当前通过风险偏高，需要系统补课与高频模拟。";
  const solutions = mergedIssues.slice(0, 6).map((issue) => `- ${issue}：${issueSolutions[issue] || "建议专项整理该类题目并进行录音复盘。"}`);

  const summaryBlock = [
    "## 综合评价",
    "",
    `- 总体均分：${overallAverage} / 5`,
    `- 加权总分：${weighted.score.toFixed(1)} / 100`,
    `- 总体判断：${overallLevel}`,
    `- 主要问题：${mergedIssues.length ? mergedIssues.join("、") : "当前未记录明显共性问题，建议继续通过追问验证深度。"}`,
    "",
    "## 亮点总结",
    "",
    ...(strengths.length ? strengths.slice(0, 4).map((item) => `- ${item}`) : ["- 暂未记录到特别突出的稳定强项，建议在下次模拟中重点标记表现好的题目。"]),
    "",
    "## 重点短板",
    "",
    ...(weakQuestions.length
      ? weakQuestions.slice(0, 6).map(
          (item, index) =>
            `${index + 1}. [${item.stage}] ${item.question}，评分 ${item.score} / 5；主要问题：${
              item.issues.length ? item.issues.join("、") : "表达或深度仍需补强"
            }；备注：${item.notes}`,
        )
      : ["1. 本轮记录中没有明显弱项，但建议继续提高追问强度，验证真实上限。"]),
    "",
    "## 改进方案",
    "",
    ...(solutions.length ? solutions : ["- 建议继续扩大题量、增加限时追问，并把回答录音后逐题复盘。"]),
    "",
    "## 考前 48 小时建议",
    "",
    "- 先把英语自我介绍、报考动机、优缺点三类题压缩成 60 到 90 秒稳定表达，不再临时扩充新内容。",
    "- 专业课优先回顾最高频题：进程线程、死锁、TCP/UDP、三次握手四次挥手、事务 ACID、链表与顺序表、快速排序。",
    "- 毕设和项目题只准备固定框架：做什么、为什么这么做、你负责什么、效果如何、哪里还能优化。",
    "- AI 热点只保留少量高频观点：大模型影响、RAG、Agent、幻觉问题，保证每题都能说出定义、价值和风险。",
    "- 最后再做 1 到 2 次完整限时模拟，重点纠正卡壳、答太散、定义不清，不建议再拉长学习战线。",
    "",
  ];

  return [...header, summaryBlock.join("\n"), ...stageBlocks].join("\n");
}

function summarizeIssues(issues) {
  const countMap = new Map();
  issues.forEach((issue) => {
    countMap.set(issue, (countMap.get(issue) || 0) + 1);
  });

  return [...countMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([issue]) => issue);
}

function computeStageAverage(stageId) {
  const records = appState.stages[stageId] || [];
  if (!records.length) return 0;
  return records.reduce((sum, record) => sum + Number(record.score || 0), 0) / records.length;
}

function computeWeightedScore() {
  const weights = appState.meta.weights;
  const totalWeight = Object.values(weights).reduce((sum, value) => sum + Number(value || 0), 0);
  if (totalWeight <= 0) {
    return { totalWeight, score: 0 };
  }

  const weightedRaw = stageConfigs.reduce((sum, stage) => {
    const stageAverage = computeStageAverage(stage.id);
    const weight = Number(weights[stage.id] || 0);
    return sum + (stageAverage / 5) * weight;
  }, 0);

  return {
    totalWeight,
    score: (weightedRaw / totalWeight) * 100,
  };
}

function getCurrentElapsedMs() {
  const timer = appState.meta.timer;
  if (!timer.running || !timer.startedAt) {
    return Number(timer.elapsedMs || 0);
  }
  return Number(timer.elapsedMs || 0) + (Date.now() - timer.startedAt);
}

function formatDuration(ms) {
  const safeMs = Math.max(0, Number(ms || 0));
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const hours = Math.floor(minutes / 60);
  const remainMinutes = minutes % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(remainMinutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function syncTimerUI() {
  const timer = appState.meta.timer;
  const elapsed = getCurrentElapsedMs();
  timerDisplay.textContent = formatDuration(elapsed);
  timerStatus.textContent = timer.running ? "进行中" : timer.elapsedMs > 0 ? "已暂停" : "未开始";

  if (elapsed < TARGET_DURATION_MIN_MS) {
    timerGuide.textContent = "建议总时长控制在 15-20 分钟，当前还偏短。";
  } else if (elapsed <= TARGET_DURATION_MAX_MS) {
    timerGuide.textContent = "当前时长处于建议区间内。";
  } else {
    timerGuide.textContent = "已经超过建议时长，后续追问建议收紧。";
  }
}

function startTimer() {
  const timer = appState.meta.timer;
  if (timer.running) return;
  timer.running = true;
  timer.startedAt = Date.now();
  syncTimerUI();
  startTimerTick();
  saveState();
}

function pauseTimer() {
  const timer = appState.meta.timer;
  if (!timer.running) return;
  timer.elapsedMs = getCurrentElapsedMs();
  timer.running = false;
  timer.startedAt = null;
  stopTimerTick();
  syncTimerUI();
  saveState();
}

function resetTimer() {
  appState.meta.timer = {
    elapsedMs: 0,
    startedAt: null,
    running: false,
  };
  stopTimerTick();
  syncTimerUI();
  saveState();
}

function startTimerTick() {
  stopTimerTick();
  timerInterval = window.setInterval(() => {
    syncTimerUI();
  }, TIMER_INTERVAL_MS);
}

function stopTimerTick() {
  if (timerInterval) {
    window.clearInterval(timerInterval);
    timerInterval = null;
  }
}

async function initApp() {
  await hydrateSession();
  await loadQuestionData();
  resetQuestionForm();
  stageConfigs.forEach((stage) => {
    if (!appState.stages[stage.id]?.length) {
      drawStage(stage.id);
    }
  });
  if (appState.meta.timer.running) {
    startTimerTick();
  }
  render();
  saveState();
  await refreshUserList();
  await refreshQuestionList();
}

initApp().catch((error) => {
  console.error(error);
  window.alert(error.message || "初始化失败。");
});
