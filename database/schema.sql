--
-- PostgreSQL database dump
--

\restrict YlicfHzz47psPlNTnbaHH0qIOL7ZRrcGBG3MM9Gms99WBwGY7dHWeOObBUAf8Wr

-- Dumped from database version 15.15
-- Dumped by pg_dump version 15.15

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;


--
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';


--
-- Name: assignment_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.assignment_status AS ENUM (
    'pending',
    'scheduled',
    'in_progress',
    'completed',
    'expired'
);


ALTER TYPE public.assignment_status OWNER TO postgres;

--
-- Name: code_execution_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.code_execution_status AS ENUM (
    'pending',
    'success',
    'error',
    'timeout',
    'compilation_error',
    'runtime_error'
);


ALTER TYPE public.code_execution_status OWNER TO postgres;

--
-- Name: difficulty; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.difficulty AS ENUM (
    'Easy',
    'Medium',
    'Hard'
);


ALTER TYPE public.difficulty OWNER TO postgres;

--
-- Name: language; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.language AS ENUM (
    'Python',
    'Java',
    'SQL',
    'PySpark',
    'JavaScript',
    'C++',
    'C#'
);


ALTER TYPE public.language OWNER TO postgres;

--
-- Name: question_type; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.question_type AS ENUM (
    'multiple_choice',
    'coding',
    'true_false',
    'unified'
);


ALTER TYPE public.question_type OWNER TO postgres;

--
-- Name: test_status; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.test_status AS ENUM (
    'active',
    'inactive',
    'completed',
    'draft',
    'published'
);


ALTER TYPE public.test_status OWNER TO postgres;

--
-- Name: user_role; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public.user_role AS ENUM (
    'admin',
    'candidate',
    'reviewer',
    'super_admin'
);


ALTER TYPE public.user_role OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.audit_logs (
    log_id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    action character varying(255) NOT NULL,
    entity_type character varying(100) NOT NULL,
    entity_id uuid NOT NULL,
    details jsonb,
    ip_address character varying(45),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.audit_logs OWNER TO postgres;

--
-- Name: candidate_reports; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.candidate_reports (
    report_id uuid DEFAULT gen_random_uuid() NOT NULL,
    candidate_id uuid NOT NULL,
    test_id uuid NOT NULL,
    test_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    total_score double precision NOT NULL,
    total_max double precision NOT NULL,
    percentage double precision NOT NULL,
    grade character varying(1),
    mcq_score double precision DEFAULT 0.0,
    mcq_max double precision DEFAULT 0.0,
    coding_score double precision DEFAULT 0.0,
    coding_max double precision DEFAULT 0.0,
    mcq_correct integer DEFAULT 0,
    mcq_wrong integer DEFAULT 0,
    mcq_skipped integer DEFAULT 0,
    coding_passed integer DEFAULT 0,
    coding_failed integer DEFAULT 0,
    duration_seconds integer NOT NULL,
    status character varying(50) DEFAULT 'completed'::character varying,
    pdf_url character varying(512),
    json_data jsonb,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.candidate_reports OWNER TO postgres;

--
-- Name: test_assignments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.test_assignments (
    assignment_id uuid DEFAULT gen_random_uuid() NOT NULL,
    test_id uuid NOT NULL,
    candidate_id uuid NOT NULL,
    status public.assignment_status DEFAULT 'pending'::public.assignment_status NOT NULL,
    scheduled_start_time timestamp without time zone,
    scheduled_end_time timestamp without time zone,
    max_attempts integer DEFAULT 1,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    started_at timestamp without time zone,
    submitted_at timestamp without time zone,
    score double precision
);


ALTER TABLE public.test_assignments OWNER TO postgres;

--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    user_id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    full_name character varying(255) NOT NULL,
    role public.user_role DEFAULT 'candidate'::public.user_role NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: candidate_assessment_summary; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.candidate_assessment_summary AS
 SELECT u.user_id,
    u.full_name,
    u.email,
    count(DISTINCT ta.assignment_id) AS tests_taken,
    count(DISTINCT
        CASE
            WHEN (ta.status = 'completed'::public.assignment_status) THEN ta.assignment_id
            ELSE NULL::uuid
        END) AS tests_completed,
    avg(
        CASE
            WHEN (cr.report_id IS NOT NULL) THEN cr.percentage
            ELSE NULL::double precision
        END) AS avg_percentage
   FROM ((public.users u
     LEFT JOIN public.test_assignments ta ON ((u.user_id = ta.candidate_id)))
     LEFT JOIN public.candidate_reports cr ON ((ta.assignment_id = cr.report_id)))
  WHERE (u.role = 'candidate'::public.user_role)
  GROUP BY u.user_id, u.full_name, u.email;


ALTER TABLE public.candidate_assessment_summary OWNER TO postgres;

--
-- Name: candidate_profiles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.candidate_profiles (
    profile_id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    phone character varying(20),
    resume_url character varying(512),
    skills text[] DEFAULT '{}'::text[],
    experience_years integer,
    bio text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.candidate_profiles OWNER TO postgres;

--
-- Name: candidate_skill_matches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.candidate_skill_matches (
    match_id uuid DEFAULT gen_random_uuid() NOT NULL,
    candidate_id uuid NOT NULL,
    extraction_id uuid NOT NULL,
    required_skills text[] NOT NULL,
    candidate_skills text[] NOT NULL,
    matched_skills text[] NOT NULL,
    missing_skills text[] NOT NULL,
    match_percentage double precision NOT NULL,
    skill_gap_analysis text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.candidate_skill_matches OWNER TO postgres;

--
-- Name: candidate_tokens; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.candidate_tokens (
    token_id uuid NOT NULL,
    token_hash character varying(64) NOT NULL,
    test_id uuid NOT NULL,
    candidate_id uuid NOT NULL,
    candidate_email character varying(255) NOT NULL,
    is_used boolean DEFAULT false,
    used_at timestamp without time zone,
    expires_at timestamp without time zone NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.candidate_tokens OWNER TO postgres;

--
-- Name: code_analysis_results; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.code_analysis_results (
    analysis_id uuid DEFAULT gen_random_uuid() NOT NULL,
    submission_id uuid NOT NULL,
    candidate_id uuid NOT NULL,
    total_score integer,
    style_score integer,
    maintainability_score integer,
    complexity_score integer,
    security_score integer,
    improvements_suggested text,
    detailed_analysis text,
    code_review jsonb,
    time_complexity character varying(50),
    space_complexity character varying(50),
    error character varying(255),
    analysis_timestamp timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.code_analysis_results OWNER TO postgres;

--
-- Name: code_drafts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.code_drafts (
    draft_id uuid DEFAULT gen_random_uuid() NOT NULL,
    candidate_id uuid NOT NULL,
    problem_id uuid NOT NULL,
    language public.language NOT NULL,
    code text NOT NULL,
    cursor_position integer DEFAULT 0,
    session_id character varying(255),
    last_saved_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.code_drafts OWNER TO postgres;

--
-- Name: code_submissions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.code_submissions (
    submission_id uuid DEFAULT gen_random_uuid() NOT NULL,
    candidate_id uuid NOT NULL,
    problem_id uuid NOT NULL,
    language public.language NOT NULL,
    code text NOT NULL,
    stdin text DEFAULT ''::text,
    status public.code_execution_status DEFAULT 'pending'::public.code_execution_status NOT NULL,
    stdout text DEFAULT ''::text,
    stderr text DEFAULT ''::text,
    output text DEFAULT ''::text,
    expected_output text DEFAULT ''::text,
    is_passed boolean DEFAULT false,
    passed_test_cases integer DEFAULT 0,
    total_test_cases integer DEFAULT 0,
    execution_time_ms double precision,
    memory_used_mb double precision,
    submitted_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.code_submissions OWNER TO postgres;

--
-- Name: coding_questions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.coding_questions (
    question_id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(255) NOT NULL,
    description text NOT NULL,
    difficulty public.difficulty NOT NULL,
    language public.language NOT NULL,
    sample_input text,
    sample_output text,
    constraints text,
    test_cases jsonb DEFAULT '[]'::jsonb,
    labels text[] DEFAULT '{}'::text[],
    time_limit_seconds integer DEFAULT 5,
    memory_limit_mb integer DEFAULT 256,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.coding_questions OWNER TO postgres;

--
-- Name: mcq_questions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.mcq_questions (
    question_id uuid DEFAULT gen_random_uuid() NOT NULL,
    question_text text NOT NULL,
    option_a text NOT NULL,
    option_b text NOT NULL,
    option_c text NOT NULL,
    option_d text NOT NULL,
    correct_answer character varying(1) NOT NULL,
    difficulty public.difficulty NOT NULL,
    language public.language NOT NULL,
    explanation text,
    tags text[] DEFAULT '{}'::text[],
    marks integer DEFAULT 1,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT mcq_questions_correct_answer_check CHECK (((correct_answer)::text = ANY ((ARRAY['A'::character varying, 'B'::character varying, 'C'::character varying, 'D'::character varying])::text[])))
);


ALTER TABLE public.mcq_questions OWNER TO postgres;

--
-- Name: proctoring_data; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.proctoring_data (
    proctoring_id uuid DEFAULT gen_random_uuid() NOT NULL,
    assignment_id uuid NOT NULL,
    flagged_faces integer DEFAULT 0,
    focus_deviation_percent double precision DEFAULT 0.0,
    cheating_events integer DEFAULT 0,
    unusual_activity text DEFAULT 'None detected'::text,
    frame_captures integer DEFAULT 0,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.proctoring_data OWNER TO postgres;

--
-- Name: proctoring_frame_captures; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.proctoring_frame_captures (
    capture_id uuid DEFAULT gen_random_uuid() NOT NULL,
    assignment_id uuid NOT NULL,
    "timestamp" timestamp without time zone NOT NULL,
    frame_url character varying(512),
    face_detected boolean DEFAULT false,
    faces_count integer DEFAULT 0,
    suspicious_activity boolean DEFAULT false,
    activity_type character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.proctoring_frame_captures OWNER TO postgres;

--
-- Name: skill_extractions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.skill_extractions (
    extraction_id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_description text NOT NULL,
    extracted_skills text[] NOT NULL,
    skill_scores double precision[],
    extracted_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.skill_extractions OWNER TO postgres;

--
-- Name: test_answers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.test_answers (
    answer_id uuid DEFAULT gen_random_uuid() NOT NULL,
    assignment_id uuid NOT NULL,
    test_id uuid NOT NULL,
    question_id uuid NOT NULL,
    question_type public.question_type NOT NULL,
    candidate_id uuid NOT NULL,
    selected_option character varying(1),
    is_correct_mcq boolean,
    code_submission_id uuid,
    code text,
    language public.language,
    code_status public.code_execution_status DEFAULT 'pending'::public.code_execution_status,
    code_output text,
    code_passed boolean DEFAULT false,
    score double precision DEFAULT 0.0,
    max_score double precision DEFAULT 1.0,
    time_spent_seconds integer DEFAULT 0,
    ai_analysis text,
    ai_review_notes text,
    code_quality_score double precision,
    submitted_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT test_answers_selected_option_check CHECK (((selected_option IS NULL) OR ((selected_option)::text = ANY ((ARRAY['A'::character varying, 'B'::character varying, 'C'::character varying, 'D'::character varying])::text[]))))
);


ALTER TABLE public.test_answers OWNER TO postgres;

--
-- Name: tests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.tests (
    test_id uuid DEFAULT gen_random_uuid() NOT NULL,
    test_name character varying(255) NOT NULL,
    created_by uuid NOT NULL,
    duration_minutes integer NOT NULL,
    status public.test_status DEFAULT 'draft'::public.test_status NOT NULL,
    description text,
    tags text[] DEFAULT '{}'::text[],
    total_marks integer DEFAULT 0,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    passing_marks integer DEFAULT 0
);


ALTER TABLE public.tests OWNER TO postgres;

--
-- Name: test_performance_summary; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.test_performance_summary AS
 SELECT t.test_id,
    t.test_name,
    count(DISTINCT ta.candidate_id) AS total_candidates,
    avg(
        CASE
            WHEN (ta.status = 'completed'::public.assignment_status) THEN ta.score
            ELSE NULL::double precision
        END) AS avg_score,
    count(DISTINCT
        CASE
            WHEN (ta.status = 'completed'::public.assignment_status) THEN ta.candidate_id
            ELSE NULL::uuid
        END) AS completed_count
   FROM (public.tests t
     LEFT JOIN public.test_assignments ta ON ((t.test_id = ta.test_id)))
  GROUP BY t.test_id, t.test_name;


ALTER TABLE public.test_performance_summary OWNER TO postgres;

--
-- Name: test_questions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.test_questions (
    test_question_id uuid DEFAULT gen_random_uuid() NOT NULL,
    test_id uuid NOT NULL,
    question_type public.question_type NOT NULL,
    question_id uuid NOT NULL,
    order_index integer NOT NULL,
    marks integer DEFAULT 1,
    time_limit_seconds integer,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.test_questions OWNER TO postgres;

--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (log_id);


--
-- Name: candidate_profiles candidate_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_profiles
    ADD CONSTRAINT candidate_profiles_pkey PRIMARY KEY (profile_id);


--
-- Name: candidate_profiles candidate_profiles_user_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_profiles
    ADD CONSTRAINT candidate_profiles_user_id_key UNIQUE (user_id);


--
-- Name: candidate_reports candidate_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_reports
    ADD CONSTRAINT candidate_reports_pkey PRIMARY KEY (report_id);


--
-- Name: candidate_skill_matches candidate_skill_matches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_skill_matches
    ADD CONSTRAINT candidate_skill_matches_pkey PRIMARY KEY (match_id);


--
-- Name: candidate_tokens candidate_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_tokens
    ADD CONSTRAINT candidate_tokens_pkey PRIMARY KEY (token_id);


--
-- Name: candidate_tokens candidate_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_tokens
    ADD CONSTRAINT candidate_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: code_analysis_results code_analysis_results_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.code_analysis_results
    ADD CONSTRAINT code_analysis_results_pkey PRIMARY KEY (analysis_id);


--
-- Name: code_analysis_results code_analysis_results_submission_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.code_analysis_results
    ADD CONSTRAINT code_analysis_results_submission_id_key UNIQUE (submission_id);


--
-- Name: code_drafts code_drafts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.code_drafts
    ADD CONSTRAINT code_drafts_pkey PRIMARY KEY (draft_id);


--
-- Name: code_submissions code_submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.code_submissions
    ADD CONSTRAINT code_submissions_pkey PRIMARY KEY (submission_id);


--
-- Name: coding_questions coding_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.coding_questions
    ADD CONSTRAINT coding_questions_pkey PRIMARY KEY (question_id);


--
-- Name: mcq_questions mcq_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mcq_questions
    ADD CONSTRAINT mcq_questions_pkey PRIMARY KEY (question_id);


--
-- Name: proctoring_data proctoring_data_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.proctoring_data
    ADD CONSTRAINT proctoring_data_pkey PRIMARY KEY (proctoring_id);


--
-- Name: proctoring_frame_captures proctoring_frame_captures_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.proctoring_frame_captures
    ADD CONSTRAINT proctoring_frame_captures_pkey PRIMARY KEY (capture_id);


--
-- Name: skill_extractions skill_extractions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.skill_extractions
    ADD CONSTRAINT skill_extractions_pkey PRIMARY KEY (extraction_id);


--
-- Name: test_answers test_answers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_answers
    ADD CONSTRAINT test_answers_pkey PRIMARY KEY (answer_id);


--
-- Name: test_assignments test_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_assignments
    ADD CONSTRAINT test_assignments_pkey PRIMARY KEY (assignment_id);


--
-- Name: test_assignments test_assignments_test_id_candidate_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_assignments
    ADD CONSTRAINT test_assignments_test_id_candidate_id_key UNIQUE (test_id, candidate_id);


--
-- Name: test_questions test_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_questions
    ADD CONSTRAINT test_questions_pkey PRIMARY KEY (test_question_id);


--
-- Name: test_questions test_questions_test_id_order_index_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_questions
    ADD CONSTRAINT test_questions_test_id_order_index_key UNIQUE (test_id, order_index);


--
-- Name: tests tests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tests
    ADD CONSTRAINT tests_pkey PRIMARY KEY (test_id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (user_id);


--
-- Name: idx_analysis_candidate; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_analysis_candidate ON public.code_analysis_results USING btree (candidate_id);


--
-- Name: idx_analysis_submission; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_analysis_submission ON public.code_analysis_results USING btree (submission_id);


--
-- Name: idx_answers_assignment; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_answers_assignment ON public.test_answers USING btree (assignment_id);


--
-- Name: idx_answers_assignment_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_answers_assignment_type ON public.test_answers USING btree (assignment_id, question_type);


--
-- Name: idx_answers_candidate; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_answers_candidate ON public.test_answers USING btree (candidate_id);


--
-- Name: idx_answers_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_answers_status ON public.test_answers USING btree (code_status);


--
-- Name: idx_answers_submitted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_answers_submitted_at ON public.test_answers USING btree (submitted_at DESC);


--
-- Name: idx_assignments_candidate; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_assignments_candidate ON public.test_assignments USING btree (candidate_id);


--
-- Name: idx_assignments_candidate_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_assignments_candidate_status ON public.test_assignments USING btree (candidate_id, status);


--
-- Name: idx_assignments_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_assignments_status ON public.test_assignments USING btree (status);


--
-- Name: idx_assignments_test; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_assignments_test ON public.test_assignments USING btree (test_id);


--
-- Name: idx_coding_difficulty; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_coding_difficulty ON public.coding_questions USING btree (difficulty);


--
-- Name: idx_coding_language; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_coding_language ON public.coding_questions USING btree (language);


--
-- Name: idx_drafts_candidate_session; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_drafts_candidate_session ON public.code_drafts USING btree (candidate_id, session_id);


--
-- Name: idx_logs_entity; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_logs_entity ON public.audit_logs USING btree (entity_type, entity_id);


--
-- Name: idx_logs_user; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_logs_user ON public.audit_logs USING btree (user_id);


--
-- Name: idx_mcq_difficulty; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_mcq_difficulty ON public.mcq_questions USING btree (difficulty);


--
-- Name: idx_mcq_language; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_mcq_language ON public.mcq_questions USING btree (language);


--
-- Name: idx_reports_candidate; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_reports_candidate ON public.candidate_reports USING btree (candidate_id);


--
-- Name: idx_reports_created_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_reports_created_at ON public.candidate_reports USING btree (created_at DESC);


--
-- Name: idx_reports_test; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_reports_test ON public.candidate_reports USING btree (test_id);


--
-- Name: idx_submissions_candidate; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_submissions_candidate ON public.code_submissions USING btree (candidate_id);


--
-- Name: idx_submissions_candidate_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_submissions_candidate_status ON public.code_submissions USING btree (candidate_id, status);


--
-- Name: idx_submissions_problem; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_submissions_problem ON public.code_submissions USING btree (problem_id);


--
-- Name: idx_submissions_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_submissions_status ON public.code_submissions USING btree (status);


--
-- Name: idx_test_questions_test_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_test_questions_test_id ON public.test_questions USING btree (test_id);


--
-- Name: idx_tests_created_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_tests_created_at ON public.tests USING btree (created_at DESC);


--
-- Name: idx_tests_created_by; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_tests_created_by ON public.tests USING btree (created_by);


--
-- Name: idx_tests_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_tests_status ON public.tests USING btree (status);


--
-- Name: idx_users_email; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_users_email ON public.users USING btree (email);


--
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_users_role ON public.users USING btree (role);


--
-- Name: audit_logs audit_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE SET NULL;


--
-- Name: candidate_profiles candidate_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_profiles
    ADD CONSTRAINT candidate_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: candidate_reports candidate_reports_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_reports
    ADD CONSTRAINT candidate_reports_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: candidate_reports candidate_reports_test_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_reports
    ADD CONSTRAINT candidate_reports_test_id_fkey FOREIGN KEY (test_id) REFERENCES public.tests(test_id) ON DELETE CASCADE;


--
-- Name: candidate_skill_matches candidate_skill_matches_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_skill_matches
    ADD CONSTRAINT candidate_skill_matches_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: candidate_skill_matches candidate_skill_matches_extraction_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_skill_matches
    ADD CONSTRAINT candidate_skill_matches_extraction_id_fkey FOREIGN KEY (extraction_id) REFERENCES public.skill_extractions(extraction_id) ON DELETE CASCADE;


--
-- Name: candidate_tokens candidate_tokens_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_tokens
    ADD CONSTRAINT candidate_tokens_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.users(user_id);


--
-- Name: candidate_tokens candidate_tokens_test_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.candidate_tokens
    ADD CONSTRAINT candidate_tokens_test_id_fkey FOREIGN KEY (test_id) REFERENCES public.tests(test_id);


--
-- Name: code_analysis_results code_analysis_results_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.code_analysis_results
    ADD CONSTRAINT code_analysis_results_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: code_analysis_results code_analysis_results_submission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.code_analysis_results
    ADD CONSTRAINT code_analysis_results_submission_id_fkey FOREIGN KEY (submission_id) REFERENCES public.code_submissions(submission_id) ON DELETE CASCADE;


--
-- Name: code_drafts code_drafts_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.code_drafts
    ADD CONSTRAINT code_drafts_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: code_drafts code_drafts_problem_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.code_drafts
    ADD CONSTRAINT code_drafts_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES public.coding_questions(question_id) ON DELETE CASCADE;


--
-- Name: code_submissions code_submissions_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.code_submissions
    ADD CONSTRAINT code_submissions_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: code_submissions code_submissions_problem_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.code_submissions
    ADD CONSTRAINT code_submissions_problem_id_fkey FOREIGN KEY (problem_id) REFERENCES public.coding_questions(question_id) ON DELETE CASCADE;


--
-- Name: test_answers fk_answers_submission; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_answers
    ADD CONSTRAINT fk_answers_submission FOREIGN KEY (code_submission_id) REFERENCES public.code_submissions(submission_id) ON DELETE SET NULL;


--
-- Name: proctoring_data proctoring_data_assignment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.proctoring_data
    ADD CONSTRAINT proctoring_data_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.test_assignments(assignment_id) ON DELETE CASCADE;


--
-- Name: proctoring_frame_captures proctoring_frame_captures_assignment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.proctoring_frame_captures
    ADD CONSTRAINT proctoring_frame_captures_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.test_assignments(assignment_id) ON DELETE CASCADE;


--
-- Name: test_answers test_answers_assignment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_answers
    ADD CONSTRAINT test_answers_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.test_assignments(assignment_id) ON DELETE CASCADE;


--
-- Name: test_answers test_answers_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_answers
    ADD CONSTRAINT test_answers_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: test_answers test_answers_test_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_answers
    ADD CONSTRAINT test_answers_test_id_fkey FOREIGN KEY (test_id) REFERENCES public.tests(test_id) ON DELETE CASCADE;


--
-- Name: test_assignments test_assignments_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_assignments
    ADD CONSTRAINT test_assignments_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.users(user_id) ON DELETE CASCADE;


--
-- Name: test_assignments test_assignments_test_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_assignments
    ADD CONSTRAINT test_assignments_test_id_fkey FOREIGN KEY (test_id) REFERENCES public.tests(test_id) ON DELETE CASCADE;


--
-- Name: test_questions test_questions_test_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_questions
    ADD CONSTRAINT test_questions_test_id_fkey FOREIGN KEY (test_id) REFERENCES public.tests(test_id) ON DELETE CASCADE;


--
-- Name: tests tests_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tests
    ADD CONSTRAINT tests_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(user_id);


--
-- PostgreSQL database dump complete
--

\unrestrict YlicfHzz47psPlNTnbaHH0qIOL7ZRrcGBG3MM9Gms99WBwGY7dHWeOObBUAf8Wr

